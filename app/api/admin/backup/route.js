import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireSuperAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import {
  LAST_BACKUP_KEY, BACKUP_RUN_KEY, RUN_TTL_MS, PAGE_ROWS, PAGE_ROWS_MAX, PAGE_BYTES,
  TABLE_NAME, cleanManifest, isExcludedTable, redactRows, isSkippedRow,
} from '@/lib/backup';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 60;

/* Admin → Data Backup. Super Admin only (which also means two-step sign-in).
 *
 *   GET                       what there is to back up, and when it was last done
 *   POST { action: 'start' }  begin a run — written to the audit log BEFORE any
 *                             row can be read, and returns the run id
 *   GET ?table&from&size&run  one page of one table, credentials stripped
 *   POST { action: 'finish' } record that the backup was completed
 *
 * Rows are only served to a run that was started through POST, so there is no
 * way to read the tables through this route without leaving an audit entry.
 * The file itself is assembled in the admin's browser (lib/backup.js): the
 * host caps the size of a single response, and a whole database does not fit.
 */

const MIGRATION_HINT =
  'Run supabase/migration_backup_export.sql once in the Supabase SQL Editor, then open this page again.';

async function loadManifest(sb) {
  const { data, error } = await sb.rpc('tnr_backup_manifest');
  if (error) return { error };
  return { manifest: cleanManifest(data) };
}

async function readSetting(sb, key) {
  const { data } = await sb.from('membership_settings')
    .select('value, updated_by, updated_at').eq('key', key).maybeSingle();
  if (!data?.value) return null;
  try { return typeof data.value === 'string' ? JSON.parse(data.value) : data.value; } catch { return null; }
}

async function writeSetting(sb, key, value, by) {
  return sb.from('membership_settings').upsert({
    key, value: JSON.stringify(value), updated_by: by, updated_at: new Date().toISOString(),
  }, { onConflict: 'key' });
}

export async function GET(req) {
  const { admin, res } = await requireSuperAdmin(req);
  if (res) return res;
  const sb = supabaseAdmin();
  const url = new URL(req.url);
  const table = url.searchParams.get('table');

  const { manifest, error } = await loadManifest(sb);
  if (error) return fail('MIGRATION_NEEDED', 409, { message: `The backup function is not installed. ${MIGRATION_HINT}` });

  // ── Overview ──
  if (!table) {
    return ok({
      tables: manifest.tables.map(t => ({ name: t.name, pk: t.pk, withheld: t.withheld })),
      sequences: manifest.sequences,
      excluded: manifest.excluded,
      last: await readSetting(sb, LAST_BACKUP_KEY),
    });
  }

  // ── One page of one table ──
  if (!TABLE_NAME.test(table) || isExcludedTable(table))
    return fail('NOT_ALLOWED', 403, { message: 'That table is not part of a backup.' });
  const entry = manifest.tables.find(t => t.name === table);
  if (!entry) return fail('UNKNOWN_TABLE', 404, { message: 'No such table.' });

  // Only a run that was started — and audited — may read rows, and only the
  // admin who started it.
  const run = await readSetting(sb, BACKUP_RUN_KEY);
  const runId = url.searchParams.get('run') || '';
  if (!run || !runId || run.id !== runId || run.by !== (admin.username || 'admin')
      || Date.now() - new Date(run.at).getTime() > RUN_TTL_MS)
    return fail('RUN_EXPIRED', 403, { message: 'This backup run has expired. Start the backup again.' });

  const from = Math.max(0, Math.floor(Number(url.searchParams.get('from')) || 0));
  const size = Math.min(PAGE_ROWS_MAX, Math.max(1, Math.floor(Number(url.searchParams.get('size')) || PAGE_ROWS)));

  let q = sb.from(table).select('*');
  // A stable order, or paging could skip or repeat rows.
  for (const col of entry.pk) q = q.order(col, { ascending: true });
  const { data, error: readErr } = await q.range(from, from + size - 1);
  if (readErr) return fail('READ_FAILED', 500, { message: `Could not read ${table}.`, table });

  const fetched = data || [];
  // Stay under the host's response ceiling: send fewer rows and let the caller
  // ask for the rest.
  const rows = [];
  let bytes = 0;
  let taken = 0;                       // rows of this page dealt with, kept or not
  for (const row of redactRows(table, fetched)) {
    if (isSkippedRow(table, row)) { taken++; continue; }
    const b = JSON.stringify(row).length;
    if (rows.length && bytes + b > PAGE_BYTES) break;
    rows.push(row); bytes += b; taken++;
  }
  return ok({
    table, rows,
    next: from + taken,
    done: taken === fetched.length && fetched.length < size,
  });
}

export async function POST(req) {
  const { admin, res } = await requireSuperAdmin(req);
  if (res) return res;
  const sb = supabaseAdmin();
  const b = await readJson(req);
  const by = admin.username || 'admin';

  if (b.action === 'start') {
    const { error } = await loadManifest(sb);
    if (error) return fail('MIGRATION_NEEDED', 409, { message: `The backup function is not installed. ${MIGRATION_HINT}` });

    const run = { id: randomUUID(), by, at: new Date().toISOString() };
    const { error: wErr } = await writeSetting(sb, BACKUP_RUN_KEY, run, by);
    if (wErr) return fail('START_FAILED', 500, { message: 'Could not start the backup.' });
    await logAudit({ action: 'DATA_BACKUP_STARTED', actor: by, details: `run=${run.id}`, ip: clientIp(req) });
    return ok({ run: run.id });
  }

  if (b.action === 'finish') {
    const run = await readSetting(sb, BACKUP_RUN_KEY);
    if (!run || run.id !== b.run || run.by !== by)
      return fail('RUN_EXPIRED', 403, { message: 'This backup run has expired.' });

    const tables = Math.max(0, Math.floor(Number(b.tables) || 0));
    const rows = Math.max(0, Math.floor(Number(b.rows) || 0));
    const last = { at: new Date().toISOString(), by, tables, rows };
    await writeSetting(sb, LAST_BACKUP_KEY, last, by);
    // The run is over: its id can no longer be used to read anything.
    await sb.from('membership_settings').delete().eq('key', BACKUP_RUN_KEY);
    await logAudit({
      action: 'DATA_BACKUP_DOWNLOADED', actor: by,
      details: `run=${run.id}; tables=${tables}; rows=${rows}`, ip: clientIp(req),
    });
    return ok({ last });
  }

  return fail('BAD_ACTION', 400, { message: 'Unknown action.' });
}
