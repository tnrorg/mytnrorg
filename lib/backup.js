/* Data Backup — what leaves the server, what never does, and how a backup is
 * turned back into a database.
 *
 * WHY THIS EXISTS
 * In December 2026 the production database was deleted and there was no copy
 * of it: the membership register had to be rebuilt from sent email. A Super
 * Admin can now download the whole database as one file and keep it somewhere
 * safe, and that file carries its own restore script.
 *
 * WHAT IS IN A BACKUP
 * Every table in the database, row for row, except the ones named in
 * EXCLUDED_TABLES. The table list comes from the database at the moment of the
 * backup (supabase/migration_backup_export.sql), not from a list in this file,
 * so a table added later is included without anyone remembering to add it.
 *
 * WHAT IS NEVER IN A BACKUP
 * Sign-in credentials. A backup file ends up on a laptop or a drive, and a
 * file that also held password hashes and two-step secrets would turn a lost
 * laptop into a way of signing in as an admin. So:
 *   - admin accounts are left out entirely (recreated by hand after a restore),
 *   - member password hashes and invitation tokens are stripped; after a
 *     restore members set a new password with "Send password emails".
 * Everything else, including members' personal details, IS in the file — it is
 * as sensitive as the database itself and must be stored accordingly.
 *
 * This module is plain JavaScript with no server imports: the admin screen
 * uses it in the browser to assemble the file, and the tests run it in Node.
 */

export const BACKUP_FORMAT = 'tnr-backup';
export const BACKUP_VERSION = 1;

/** membership_settings keys. */
export const LAST_BACKUP_KEY = 'last_data_backup';     // { at, by, tables, rows }
export const BACKUP_RUN_KEY = 'data_backup_run';       // { id, by, at } — the run in progress
export const RESTORE_MARK_KEY = 'data_restore_progress';

/** A started run may read tables for this long. */
export const RUN_TTL_MS = 30 * 60 * 1000;

/** Rows per request, and a ceiling on one response's size (the host caps
 *  response bodies; a table of long transcripts can exceed it in 500 rows). */
export const PAGE_ROWS = 500;
export const PAGE_ROWS_MAX = 1000;
export const PAGE_BYTES = 3000000;

/** Remind the admin when the newest backup is older than this. */
export const BACKUP_STALE_DAYS = 7;

/** Tables that are never exported, with the reason shown to the admin. */
export const EXCLUDED_TABLES = {
  admin_users: 'Admin sign-in accounts (passwords and two-step secrets). Create them again by hand after a restore.',
  admin_2fa_challenges: 'Short-lived admin sign-in codes.',
  otp_verifications: 'Short-lived one-time codes.',
  login_attempts: 'Short-lived sign-in throttling records.',
};

/** Columns stripped from exported rows, per table. */
const WITHHELD = {
  membership_members: ['password_hash', 'invite_token'],
  membership_applications: ['password_hash'],
  meetings: ['password_hash'],
};

/* A safety net for tables added later: a column with one of these names is a
 * credential wherever it appears. Deliberately narrow — "token" or "hash"
 * alone would also strip the verification hashes that keep issued letters
 * verifiable, and those are not credentials. */
const WITHHELD_ANY = /^(password|password_hash|invite_token|reset_token|totp_secret.*|backup_codes|.*_secret|secret_.*)$/i;

export const TABLE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;

export function isExcludedTable(table) {
  return Object.prototype.hasOwnProperty.call(EXCLUDED_TABLES, table);
}

export function isWithheld(table, column) {
  return (WITHHELD[table] || []).includes(column) || WITHHELD_ANY.test(column);
}

/** Strip withheld columns. Returns new objects; the input is not changed. */
export function redactRows(table, rows) {
  return (rows || []).map(row => {
    const out = {};
    for (const k of Object.keys(row)) if (!isWithheld(table, k)) out[k] = row[k];
    return out;
  });
}

/* Rows that describe a backup or restore in progress. They would be stale the
 * moment the file is written, and one of them is the id of the run itself. */
const SKIPPED_SETTINGS = new Set([BACKUP_RUN_KEY, RESTORE_MARK_KEY]);
export function isSkippedRow(table, row) {
  return table === 'membership_settings' && SKIPPED_SETTINGS.has(row?.key);
}

/** The database's manifest → the part of it a backup may use. Never throws. */
export function cleanManifest(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const tables = [];
  const excluded = [];
  for (const t of Array.isArray(src.tables) ? src.tables : []) {
    const name = String(t?.name || '');
    if (!TABLE_NAME.test(name)) continue;
    if (isExcludedTable(name)) { excluded.push({ name, reason: EXCLUDED_TABLES[name] }); continue; }
    const pk = (Array.isArray(t.pk) ? t.pk : []).map(String).filter(c => TABLE_NAME.test(c));
    tables.push({ name, pk, withheld: WITHHELD[name] || [] });
  }
  const sequences = [];
  for (const s of Array.isArray(src.sequences) ? src.sequences : []) {
    const name = String(s?.name || '');
    if (!TABLE_NAME.test(name)) continue;
    const v = s.last_value === null || s.last_value === undefined ? null : Number(s.last_value);
    sequences.push({ name, last_value: Number.isFinite(v) ? v : null, is_called: s.is_called !== false });
  }
  return { tables, sequences, excluded };
}

export class BackupError extends Error {
  constructor(message, extra = {}) { super(message); this.name = 'BackupError'; Object.assign(this, extra); }
}

/* Failures worth retrying with a smaller page: the response was too large, the
 * function ran out of time, or the network dropped. A refusal is not. */
const RETRIABLE = /^(NETWORK|HTTP_413|HTTP_5\d\d|READ_FAILED)$/;

/**
 * Read every table, page by page, into one backup object.
 *
 * @param get       (url) => Promise<json>  — the admin fetch helper
 * @param run       run id returned when the backup was started
 * @param manifest  cleaned manifest
 * @param onProgress ({ table, index, of, rows, total }) => void
 */
export async function collectBackup({ get, run, manifest, onProgress, pageRows = PAGE_ROWS, now = () => new Date() }) {
  const tables = {};
  let total = 0;
  for (let i = 0; i < manifest.tables.length; i++) {
    const t = manifest.tables[i];
    const rows = [];
    let from = 0;
    let size = pageRows;
    for (;;) {
      const r = await get(`/api/admin/backup?table=${encodeURIComponent(t.name)}&from=${from}&size=${size}&run=${encodeURIComponent(run)}`);
      if (!r?.ok) {
        if (size > 1 && RETRIABLE.test(String(r?.error || ''))) { size = Math.max(1, Math.floor(size / 4)); continue; }
        throw new BackupError(r?.message || `Could not read ${t.name}.`, { table: t.name, code: r?.error });
      }
      for (const row of r.rows) rows.push(row);
      total += r.rows.length;
      onProgress?.({ table: t.name, index: i + 1, of: manifest.tables.length, rows: rows.length, total });
      if (r.done) break;
      // A page that does not move forward would loop for ever.
      if (!(r.next > from)) throw new BackupError(`Reading ${t.name} made no progress.`, { table: t.name });
      from = r.next;
    }
    tables[t.name] = { pk: t.pk, rows };
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    created_at: now().toISOString(),
    order: manifest.tables.map(t => t.name),
    tables,
    sequences: manifest.sequences,
    excluded: manifest.excluded,
    withheld: Object.fromEntries(manifest.tables.filter(t => t.withheld.length).map(t => [t.name, t.withheld])),
  };
}

export function summarize(backup) {
  const names = backup.order || Object.keys(backup.tables || {});
  const counts = names.map(n => [n, backup.tables[n]?.rows.length || 0]);
  return { tables: names.length, rows: counts.reduce((s, c) => s + c[1], 0), counts };
}

// ───────────────────────────── restore script ─────────────────────────────

/** UTF-8 size of a string without allocating a copy of it. */
export function utf8Bytes(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; }
    else n += 3;
  }
  return n;
}

const sqlText = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** A dollar-quote tag that does not occur in the text it will wrap. */
function tagFor(text) {
  let tag = 'tnrdata';
  while (text.includes(`$${tag}$`)) tag += 'x';
  return tag;
}

/* The two helpers the script defines for itself.
 *
 * tnr_clear empties the tables a backup is about to refill, children before
 * parents so it works even where foreign keys cannot be switched off.
 *
 * tnr_load inserts rows straight from JSON. Columns are matched by name
 * against the database being restored INTO: a column that no longer exists is
 * ignored, a generated column is left to regenerate, and a column missing from
 * the backup (a withheld credential) takes its default. A table that does not
 * exist is skipped, not an error. */
const CLEARER = `create or replace function pg_temp.tnr_clear(tbls text[])
returns text language plpgsql as $tnrfn$
declare
  t text;
  n int := 0;
begin
  foreach t in array tbls loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('delete from public.%I', t);
      n := n + 1;
    end if;
  end loop;
  return n || ' tables emptied';
end
$tnrfn$;`;

/* Only used where foreign keys could not be switched off: the tables' own
 * triggers (edit locks, counters, "updated at" stamps) are paused instead, so
 * rows still go back exactly as they were. Needs table ownership, nothing more. */
const TRIGGERS = `create or replace function pg_temp.tnr_triggers(tbls text[], turn_on boolean)
returns text language plpgsql as $tnrfn$
declare
  t text;
begin
  foreach t in array tbls loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('alter table public.%I %s trigger user', t, case when turn_on then 'enable' else 'disable' end);
    end if;
  end loop;
  return case when turn_on then 'triggers on' else 'triggers paused' end;
end
$tnrfn$;`;

const LOADER = `create or replace function pg_temp.tnr_load(tbl text, data jsonb)
returns text language plpgsql as $tnrfn$
declare
  cols text;
  n int := 0;
begin
  if to_regclass(format('public.%I', tbl)) is null then
    return tbl || ': not in this database, skipped';
  end if;
  select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into cols
  from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = tbl
    and c.is_generated = 'NEVER'
    and coalesce(c.identity_generation, '') <> 'ALWAYS'
    and (data -> 0) ? c.column_name;
  if cols is null then
    return tbl || ': no matching columns, skipped';
  end if;
  execute format(
    'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)',
    tbl, cols, cols, tbl) using data;
  get diagnostics n = row_count;
  return tbl || ': ' || n;
end
$tnrfn$;`;

/**
 * Turn a backup into SQL that rebuilds the data in a NEW project.
 *
 * Split into parts small enough for the Supabase SQL Editor. Each part is one
 * transaction, checks that the part before it has run, and refuses to start
 * on a database that already holds members unless told to overwrite.
 *
 * @returns [{ name, sql }]
 */
export function buildRestoreParts(backup, { partBytes = 400000, stmtBytes = 150000 } = {}) {
  const id = backup.created_at;
  const order = backup.order || Object.keys(backup.tables);

  // 1. One statement per chunk of rows, parents before children.
  const loaded = order.filter(name => TABLE_NAME.test(name) && !isExcludedTable(name));
  const statements = [];
  for (const name of loaded) {
    const rows = redactRows(name, backup.tables[name]?.rows || []);   // belt and braces
    if (!rows.length) continue;
    let chunk = [];
    let size = 2;
    for (const row of rows) {
      const json = JSON.stringify(row);
      const b = utf8Bytes(json) + 1;
      if (chunk.length && size + b > stmtBytes) {
        statements.push(stmt(name, `[${chunk.join(',')}]`));
        chunk = []; size = 2;
      }
      chunk.push(json); size += b;
    }
    statements.push(stmt(name, `[${chunk.join(',')}]`));
  }

  // 2. Pack statements into parts.
  const bodies = [];
  let cur = [];
  let curBytes = 0;
  for (const s of statements) {
    const b = utf8Bytes(s) + 1;
    if (cur.length && curBytes + b > partBytes) { bodies.push(cur); cur = []; curBytes = 0; }
    cur.push(s); curBytes += b;
  }
  if (cur.length || !bodies.length) bodies.push(cur);

  // 3. Wrap each part.
  // Children first: the order tables are emptied in.
  const tableArray = `array[${[...loaded].reverse().map(sqlText).join(', ')}]::text[]`;
  const total = bodies.length;
  const pad = (n) => String(n).padStart(Math.max(2, String(total).length), '0');
  return bodies.map((body, i) => {
    const no = i + 1;
    const last = no === total;
    const lines = [
      `-- TNR data backup of ${id} — restore script, part ${no} of ${total}.`,
      '--',
      '-- Run ONLY on a NEW project, after the structure scripts (supabase/*.sql),',
      `-- and run the parts in order, 1 to ${total}. Each part is one transaction:`,
      '-- if it fails nothing from it is kept, and it can simply be run again.',
      '-- A restore REPLACES the contents of every table it loads.',
      '-- Contains personal data. Keep this file private.',
      '',
      'begin;',
      '',
    ];
    if (no === 1) {
      lines.push(
        '-- To restore over a database that is already in use, on purpose, remove the',
        '-- two dashes from the next line:',
        "-- set local tnr.restore_overwrite = 'yes';",
        '',
        'do $tnrguard$',
        'begin',
        "  if to_regclass('public.membership_members') is null or to_regclass('public.membership_settings') is null then",
        "    raise exception 'The tables do not exist yet. Run the structure scripts (supabase/*.sql) first.';",
        '  end if;',
        '  if (select count(*) from public.membership_members) > 0',
        "     and coalesce(current_setting('tnr.restore_overwrite', true), '') <> 'yes' then",
        "    raise exception 'This database already holds members. A restore replaces all data, so it has been stopped. See the note at the top of this file to overwrite on purpose.';",
        '  end if;',
        'end',
        '$tnrguard$;',
        '',
      );
    } else {
      lines.push(
        'do $tnrguard$',
        'begin',
        `  if (select value from public.membership_settings where key = ${sqlText(RESTORE_MARK_KEY)}) is distinct from ${sqlText(`${id}|${no - 1}`)} then`,
        `    raise exception 'Run part ${no - 1} of this same backup first (parts must be run in order, once each).';`,
        '  end if;',
        'end',
        '$tnrguard$;',
        '',
      );
    }
    lines.push(
      '-- Foreign keys and triggers are switched off for this transaction only, so',
      '-- rows can be loaded exactly as they were. If the role may not do that, the',
      '-- tables are still emptied children first and loaded parents first.',
      'do $tnrrole$',
      'begin',
      "  perform set_config('tnr.fk_checks', 'off', true);",
      "  perform set_config('session_replication_role', 'replica', true);",
      'exception when insufficient_privilege then',
      "  perform set_config('tnr.fk_checks', 'on', true);",
      "  raise notice 'Foreign-key checks stay on; loading parents first.';",
      'end',
      '$tnrrole$;',
      '',
      TRIGGERS,
      '',
      `select pg_temp.tnr_triggers(${tableArray}, false) where current_setting('tnr.fk_checks', true) = 'on';`,
      '',
      LOADER,
      '',
    );
    if (no === 1) {
      lines.push(
        '-- Empty every table this backup refills (children before parents).',
        CLEARER,
        '',
        `select pg_temp.tnr_clear(${tableArray});`,
        '',
      );
    }
    lines.push(
      ...body,
      '',
      `select pg_temp.tnr_triggers(${tableArray}, true) where current_setting('tnr.fk_checks', true) = 'on';`,
      '',
    );
    if (last) {
      lines.push('-- Sequences continue from where they stood.');
      for (const s of backup.sequences || []) {
        if (!TABLE_NAME.test(s.name) || s.last_value === null || s.last_value === undefined) continue;
        lines.push(`select setval(to_regclass(${sqlText(`public.${s.name}`)}), ${Number(s.last_value)}, ${s.is_called === false ? 'false' : 'true'}) where to_regclass(${sqlText(`public.${s.name}`)}) is not null;`);
      }
      lines.push(
        '',
        `delete from public.membership_settings where key = ${sqlText(RESTORE_MARK_KEY)};`,
        '',
        'commit;',
        '',
        "select 'Restore complete' as status,",
        '       (select count(*) from public.membership_members) as members,',
        '       (select count(*) from public.membership_applications) as applications;',
      );
    } else {
      lines.push(
        `insert into public.membership_settings (key, value) values (${sqlText(RESTORE_MARK_KEY)}, ${sqlText(`${id}|${no}`)})`,
        '  on conflict (key) do update set value = excluded.value;',
        '',
        'commit;',
        '',
        `select 'Part ${no} of ${total} done — now run part ${no + 1}' as status;`,
      );
    }
    return { name: `restore/restore-${pad(no)}-of-${pad(total)}.sql`, sql: lines.join('\n') + '\n' };
  });
}

function stmt(table, json) {
  const tag = tagFor(json);
  return `select pg_temp.tnr_load(${sqlText(table)}, $${tag}$${json}$${tag}$::jsonb);`;
}

/** The plain-language note that travels inside the backup file. */
export function restoreReadme(backup, parts) {
  const s = summarize(backup);
  const day = backup.created_at.slice(0, 10);
  return [
    `TNR DATA BACKUP — ${backup.created_at}`,
    '',
    `Tables: ${s.tables}    Rows: ${s.rows}`,
    '',
    'KEEP THIS FILE PRIVATE. It holds members\' personal details. Store it somewhere',
    'only one or two office bearers can reach (not a shared chat or a public drive).',
    '',
    'WHAT IS INSIDE',
    '  backup.json      every table, row for row (for reading or for tools)',
    `  restore/         ${parts.length} SQL file(s) that rebuild the data in a new database`,
    '  README.txt       this note',
    '',
    'WHAT IS NOT INSIDE (on purpose)',
    ...(backup.excluded || []).map(e => `  ${e.name} — ${e.reason}`),
    ...Object.entries(backup.withheld || {}).map(([t, cols]) => `  ${t}: ${cols.join(', ')} — sign-in credentials`),
    '  Files held in Supabase Storage (private documents). Photos on Cloudinary are',
    '  not affected by a database loss and are not in this file either.',
    '',
    'HOW TO RESTORE INTO A NEW SUPABASE PROJECT',
    '  1. Create the new project.',
    '  2. In the SQL Editor, run the structure scripts from the code repository',
    '     (supabase/schema.sql, then the migration files in order).',
    `  3. Run the files in restore/ one at a time, in order (01 to ${String(parts.length).padStart(2, '0')}).`,
    '     Each one ends by telling you which to run next. If a file is too large',
    '     for the SQL Editor, run that file with psql instead; the result is the same.',
    '  4. Create the Super Admin account again (admin accounts are not in a backup).',
    '  5. Point the website at the new project (environment variables) and redeploy.',
    '  6. Admin → Members → "Send password emails", so members can set a new password.',
    '',
    `ROW COUNTS ON ${day} (to check a restore against)`,
    ...s.counts.filter(c => c[1] > 0).map(([n, c]) => `  ${String(c).padStart(7)}  ${n}`),
    '',
  ].join('\n');
}

/** File name for a backup taken at `iso`. */
export function backupFileName(iso) {
  return `tnr-backup-${String(iso).slice(0, 19).replace(/[:T]/g, '-')}.zip`;
}
