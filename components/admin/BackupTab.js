'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { aGet, aPost } from './adminApi';
import {
  BACKUP_STALE_DAYS, collectBackup, buildRestoreParts, restoreReadme, summarize, backupFileName,
} from '@/lib/backup';
import { makeZip } from '@/lib/zip';

/* Admin → Data Backup (Super Admin only).
 *
 * One button: read every table through the server, assemble a single .zip in
 * this browser (the data, a restore script, and a note on how to use it) and
 * save it. Nothing is stored on the server and nothing is emailed — the file
 * goes only to the person who pressed the button.
 */
const C = { deep: '#0A3D2C', green: '#176B49', line: '#E7EAE8', muted: '#5A6660', gold: '#8A6A12', red: '#9B1C1C' };
const card = 'rounded-2xl border bg-white p-4';

const when = (iso) => {
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
};
const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

function saveFile(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function BackupTab({ toast }) {
  const [info, setInfo] = useState(null);       // overview from the server
  const [problem, setProblem] = useState('');   // why the overview could not load
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(null);       // { table, index, of, total }
  const [done, setDone] = useState(null);       // { name, tables, rows, size }
  const [showTables, setShowTables] = useState(false);
  const running = useRef(false);

  const load = useCallback(async () => {
    const r = await aGet('/api/admin/backup');
    if (!r?.ok) { setInfo(null); setProblem(r?.message || 'Could not load the backup page.'); return; }
    setProblem(''); setInfo(r);
  }, []);
  useEffect(() => { load(); }, [load]);

  // Leaving the page mid-backup throws the work away: ask first.
  useEffect(() => {
    const warn = (e) => { if (running.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  async function run() {
    if (busy || !info) return;
    setBusy(true); setDone(null); running.current = true;
    try {
      const start = await aPost('/api/admin/backup', { action: 'start' });
      if (!start?.ok) throw new Error(start?.message || 'Could not start the backup.');

      setProg({ table: '', index: 0, of: info.tables.length, total: 0 });
      const backup = await collectBackup({
        get: aGet, run: start.run,
        manifest: { tables: info.tables, sequences: info.sequences, excluded: info.excluded },
        onProgress: setProg,
      });

      setProg(p => ({ ...p, table: 'Writing the file…' }));
      const parts = buildRestoreParts(backup);
      const zip = await makeZip([
        { name: 'README.txt', data: restoreReadme(backup, parts) },
        { name: 'backup.json', data: JSON.stringify(backup) },
        ...parts.map(p => ({ name: p.name, data: p.sql })),
      ]);
      const name = backupFileName(backup.created_at);
      saveFile(zip, name);

      const s = summarize(backup);
      // Recorded only once the file has actually been produced.
      await aPost('/api/admin/backup', { action: 'finish', run: start.run, tables: s.tables, rows: s.rows });
      setDone({ name, tables: s.tables, rows: s.rows, size: zip.length, parts: parts.length });
      toast?.('Backup saved to your downloads.');
      load();
    } catch (e) {
      toast?.(e?.message || 'The backup did not complete.', 'err');
    } finally {
      running.current = false; setBusy(false); setProg(null);
    }
  }

  if (problem) return (
    <div className="max-w-3xl space-y-4">
      <h2 className="text-[20px] font-black" style={{ color: C.deep }}>Data Backup</h2>
      <div className={card} style={{ borderColor: '#F1D9A6', background: '#FFFBF1' }}>
        <p className="text-[14px] font-bold" style={{ color: C.gold }}>Not ready yet</p>
        <p className="mt-1 text-[13.5px]" style={{ color: C.muted }}>{problem}</p>
        <button onClick={load} className="mt-3 rounded-xl border px-3 py-1.5 text-[13px] font-bold"
          style={{ borderColor: C.line, color: C.deep }}>Check again</button>
      </div>
    </div>
  );
  if (!info) return <p className="p-4 text-sm" style={{ color: C.muted }}>Loading…</p>;

  const last = info.last;
  const age = last?.at ? daysSince(last.at) : null;
  const stale = age === null || age >= BACKUP_STALE_DAYS;
  const pct = prog && prog.of ? Math.round((prog.index / prog.of) * 100) : 0;

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-[20px] font-black" style={{ color: C.deep }}>Data Backup</h2>
        <p className="mt-1 text-[13.5px]" style={{ color: C.muted }}>
          Download a complete copy of the database as one file, with a script that can rebuild it
          in a new project. Take one regularly and keep it somewhere safe: if the database is ever
          lost, this file is how it comes back.
        </p>
      </div>

      {/* When it was last done — the one fact that matters between visits. */}
      <div className={card} role="status"
        style={{ borderColor: stale ? '#F1D9A6' : C.line, background: stale ? '#FFFBF1' : '#fff' }}>
        <p className="text-[12px] font-bold uppercase tracking-wider" style={{ color: C.muted }}>Last backup</p>
        {last?.at ? (
          <>
            <p className="mt-1 text-[16px] font-black" style={{ color: C.deep }}>
              {age === 0 ? 'Today' : age === 1 ? 'Yesterday' : `${age} days ago`}
            </p>
            <p className="text-[13px]" style={{ color: C.muted }}>
              {when(last.at)} by {last.by} · {last.tables} tables, {Number(last.rows).toLocaleString()} rows
            </p>
          </>
        ) : (
          <p className="mt-1 text-[16px] font-black" style={{ color: C.gold }}>No backup has been taken yet</p>
        )}
        {stale && last?.at && (
          <p className="mt-2 text-[13px] font-bold" style={{ color: C.gold }}>
            That is more than {BACKUP_STALE_DAYS} days old. Take a new one.
          </p>
        )}
      </div>

      <div className={card} style={{ borderColor: C.line }}>
        <button onClick={run} disabled={busy}
          className="rounded-xl px-5 py-2.5 text-[14px] font-bold text-white disabled:opacity-60"
          style={{ background: C.green }}>
          {busy ? 'Creating backup…' : 'Create and download backup'}
        </button>
        <p className="mt-2 text-[12.5px]" style={{ color: C.muted }}>
          Reads {info.tables.length} tables. Keep this page open until the download starts.
        </p>

        {prog && (
          <div className="mt-4" aria-live="polite">
            <div className="h-2 overflow-hidden rounded-full" style={{ background: '#EEF1EF' }}
              role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
              <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: C.green }} />
            </div>
            <p className="mt-1.5 text-[12.5px]" style={{ color: C.muted }}>
              {prog.index} of {prog.of} tables · {Number(prog.total).toLocaleString()} rows
              {prog.table ? ` · ${prog.table}` : ''}
            </p>
          </div>
        )}

        {done && (
          <div className="mt-4 rounded-xl border p-3" style={{ borderColor: '#CFE6D9', background: '#F3FAF6' }}>
            <p className="text-[14px] font-bold" style={{ color: C.deep }}>Backup complete</p>
            <p className="mt-0.5 text-[13px]" style={{ color: C.muted }}>
              {done.name} · {done.tables} tables, {done.rows.toLocaleString()} rows ·{' '}
              {(done.size / 1048576).toFixed(done.size > 10485760 ? 0 : 1)} MB · restore script in {done.parts} part{done.parts === 1 ? '' : 's'}
            </p>
            <p className="mt-1 text-[13px]" style={{ color: C.muted }}>
              It is in your Downloads folder. Move it somewhere safe now.
            </p>
          </div>
        )}
      </div>

      <div className={card} style={{ borderColor: '#F3D2D2', background: '#FFF8F8' }}>
        <p className="text-[14px] font-bold" style={{ color: C.red }}>Handle this file like the database itself</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13px]" style={{ color: C.muted }}>
          <li>It holds every member&rsquo;s personal details, including CNIC numbers and contact details, and the election records.</li>
          <li>Keep it where only one or two office bearers can reach it. Do not send it by WhatsApp or email, and do not put it in a shared folder.</li>
          <li>Keep at least two copies in different places (for example a private cloud drive and a USB drive).</li>
          <li>Every backup is written to the audit log with the name of the admin who took it.</li>
        </ul>
      </div>

      <div className={card} style={{ borderColor: C.line }}>
        <p className="text-[14px] font-bold" style={{ color: C.deep }}>What is not in the file</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13px]" style={{ color: C.muted }}>
          <li>
            <b>Passwords and sign-in secrets.</b> Admin accounts are left out, and members&rsquo; password
            hashes are removed. After a restore, create the Super Admin again and use
            &ldquo;Send password emails&rdquo; so members can set a new password.
          </li>
          <li><b>Files in storage</b> (private documents such as CNIC images). Member photos on Cloudinary are separate from the database and are not affected if it is lost.</li>
          {info.excluded.map(e => <li key={e.name}><code>{e.name}</code> — {e.reason}</li>)}
        </ul>
        <button onClick={() => setShowTables(v => !v)} aria-expanded={showTables}
          className="mt-3 text-[13px] font-bold underline underline-offset-2" style={{ color: C.green }}>
          {showTables ? 'Hide' : 'Show'} the {info.tables.length} tables that are included
        </button>
        {showTables && (
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: C.muted }}>
            {info.tables.map(t => t.name).join(', ')}
          </p>
        )}
      </div>

      <div className={card} style={{ borderColor: C.line }}>
        <p className="text-[14px] font-bold" style={{ color: C.deep }}>If the database is ever lost</p>
        <p className="mt-1 text-[13px]" style={{ color: C.muted }}>
          Open the backup file: <code>README.txt</code> inside it lists the steps. In short — create a
          new Supabase project, run the structure scripts from the code repository, then run the
          files in the <code>restore</code> folder in order.
        </p>
      </div>
    </div>
  );
}
