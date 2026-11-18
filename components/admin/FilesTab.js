'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { aGet, aPost, aPatch, aDel } from './adminApi';
import {
  KINDS, KIND_KEYS, MAX_FILE_BYTES, MAX_FILES_PER_BATCH, extOf, kindOf, isBlocked, fmtBytes, titleFromName,
} from '@/lib/fileLibrary';

/* Documents → TNR Files — the organisation's private file library.
 *
 * Upload any kind of file (PDF, JPG/PNG, Word, Excel, PowerPoint, ZIP, audio,
 * video …), optionally with a topic, a document date and notes. Files go
 * straight from this browser to private storage (so large files work), and
 * open only through short-lived signed links.
 *
 * Delete moves a file to Trash; restoring is one click. Only a super admin
 * can delete from Trash permanently.
 */

const C = { deep: '#0A3D2C', green: '#176B49', gold: '#C89A2B', ink: '#15231D', muted: '#5A6660', line: '#E7EAE8' };
const input = 'w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-[#C89A2B]';
const btn = 'rounded-lg px-3.5 py-2 text-[13px] font-bold disabled:opacity-50';
const fmtDate = (d) => (d ? new Date(String(d).length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: String(d).length === 10 ? 'UTC' : undefined }) : '');

/** PUT a file to a signed Storage URL with progress. */
function putFile(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('content-type', file.type || 'application/octet-stream');
    x.setRequestHeader('x-upsert', 'false');
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error(`Upload failed (${x.status}).`)));
    x.onerror = () => reject(new Error('Network error during upload.'));
    x.send(file);
  });
}

export default function FilesTab({ toast }) {
  const [f, setF] = useState({ q: '', topic: '', kind: '', from: '', to: '', sort: 'newest' });
  const [trash, setTrash] = useState(false);
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  const [view, setView] = useState('grid');
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(null);
  const [me, setMe] = useState(null);

  useEffect(() => { aGet('/api/admin/me').then(r => setMe(r || null)); }, []);
  const isSuper = me?.is_super === true;   // only shapes the UI; the server enforces it

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), sort: f.sort });
    if (trash) p.set('trash', '1');
    for (const k of ['q', 'topic', 'kind', 'from', 'to']) if (f[k]) p.set(k, f[k]);
    const r = await aGet(`/api/admin/files?${p}`);
    setD(r?.ok ? r : { files: [], total: 0, pageSize: 48, topics: [], stats: null, error: r?.message || 'Could not load files.' });
  }, [f, page, trash]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  const setFilter = (k) => (e) => { setPage(1); setF(s => ({ ...s, [k]: e.target.value })); };

  const open = async (file, mode) => {
    const r = await aGet(`/api/admin/files/${file.id}?mode=${mode}`);
    if (!r?.ok) { toast?.(r?.message || 'Could not open the file.', 'err'); return; }
    if (mode === 'download') window.location.href = r.url;
    else setPreview({ file, url: r.url });
  };
  const trashIt = async (file) => {
    if (!window.confirm(`Move “${file.title}” to Trash?`)) return;
    const r = await aDel(`/api/admin/files/${file.id}`);
    if (!r?.ok) { toast?.(r?.message || 'Could not delete.', 'err'); return; }
    toast?.(r.message); load();
  };
  const restore = async (file) => {
    const r = await aPatch(`/api/admin/files/${file.id}`, { restore: true });
    if (!r?.ok) { toast?.(r?.message || 'Could not restore.', 'err'); return; }
    toast?.('Restored.'); load();
  };
  const destroy = async (file) => {
    if (!window.confirm(`Delete “${file.title}” permanently?\n\nThe file itself is removed from storage. This cannot be undone.`)) return;
    const r = await aDel(`/api/admin/files/${file.id}?permanent=1`);
    if (!r?.ok) { toast?.(r?.message || 'Could not delete.', 'err'); return; }
    toast?.(r.message); load();
  };

  const pages = d ? Math.max(1, Math.ceil(d.total / d.pageSize)) : 1;
  const topics = d?.topics || [];

  return (
    <div className="tnr-doc-light mx-auto max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[.18em]" style={{ color: C.gold }}>Documents</div>
          <h2 className="text-[20px] font-black" style={{ color: C.deep }}>TNR Files</h2>
          <p className="text-[13px]" style={{ color: C.muted }}>
            TNR’s private file library — any file type, up to {MAX_FILE_BYTES / 1048576} MB each. Admins only.
            {d?.stats && <> · <b style={{ color: C.ink }}>{d.stats.files}</b> files, {fmtBytes(d.stats.bytes)}</>}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={btn} style={trash ? { background: C.deep, color: '#fff' } : { background: '#F1F4F2', color: C.deep }}
            onClick={() => { setTrash(t => !t); setPage(1); }}>
            {trash ? '← Back to files' : `🗑 Trash${d?.stats?.trashed ? ` (${d.stats.trashed})` : ''}`}
          </button>
          {!trash && <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} onClick={() => setUploading(true)}>⬆ Upload files</button>}
        </div>
      </div>

      {uploading && <Uploader topics={topics} toast={toast} onClose={(changed) => { setUploading(false); if (changed) load(); }} />}

      {/* Filters */}
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-12">
        <input className={`${input} lg:col-span-4`} style={{ borderColor: C.line }} placeholder="Search title, file name, topic or notes"
          value={f.q} onChange={setFilter('q')} aria-label="Search files" />
        <select className={`${input} lg:col-span-2`} style={{ borderColor: C.line }} value={f.topic} onChange={setFilter('topic')} aria-label="Topic">
          <option value="">All topics</option>
          {topics.map(t => <option key={t.topic} value={t.topic}>{t.topic} ({t.count})</option>)}
          <option value="__none">No topic</option>
        </select>
        <select className={`${input} lg:col-span-2`} style={{ borderColor: C.line }} value={f.kind} onChange={setFilter('kind')} aria-label="File type">
          <option value="">All types</option>
          {KIND_KEYS.map(k => <option key={k} value={k}>{KINDS[k].icon} {KINDS[k].label}</option>)}
        </select>
        <div className="flex min-w-0 gap-1 sm:col-span-2 lg:col-span-4">
          <input type="date" className={`${input} min-w-0 flex-1`} style={{ borderColor: C.line }} value={f.from} onChange={setFilter('from')} aria-label="Document date from" title="Document date from" />
          <input type="date" className={`${input} min-w-0 flex-1`} style={{ borderColor: C.line }} value={f.to} onChange={setFilter('to')} aria-label="Document date to" title="Document date to" />
        </div>
        <div className="flex min-w-0 gap-1 sm:col-span-2 lg:col-span-12">
          <select className={`${input} sm:max-w-[240px]`} style={{ borderColor: C.line }} value={f.sort} onChange={setFilter('sort')} aria-label="Sort">
            <option value="newest">Newest uploads</option><option value="oldest">Oldest uploads</option>
            <option value="date">Document date</option><option value="name">Name A–Z</option><option value="size">Largest</option>
          </select>
          <button type="button" className="rounded-xl border bg-white px-3 text-[13px]" style={{ borderColor: C.line, color: C.ink }} onClick={() => setView(v => (v === 'grid' ? 'list' : 'grid'))}
            aria-label={view === 'grid' ? 'Show as list' : 'Show as grid'} title={view === 'grid' ? 'List view' : 'Grid view'}>{view === 'grid' ? '☰' : '▦'}</button>
        </div>
      </div>

      {/* Topic chips */}
      {!trash && topics.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {topics.slice(0, 24).map(t => (
            <button key={t.topic} type="button" onClick={() => { setPage(1); setF(s => ({ ...s, topic: s.topic === t.topic ? '' : t.topic })); }}
              className="rounded-full px-3 py-1 text-[12px] font-bold border"
              style={f.topic === t.topic ? { background: C.deep, color: '#fff', borderColor: C.deep } : { background: '#fff', color: C.deep, borderColor: C.line }}>
              {t.topic} <span style={{ opacity: 0.6 }}>{t.count}</span>
            </button>
          ))}
        </div>
      )}

      {d?.error && <p className="mb-3 rounded-xl px-4 py-3 text-[13.5px]" style={{ background: 'rgba(170,60,60,.09)', color: '#8A2F2F' }}>{d.error}</p>}
      {!d && <p className="text-[14px] text-gray-500">Loading…</p>}
      {d && !d.error && !d.files.length && (
        <div className="rounded-2xl border border-dashed bg-white p-10 text-center" style={{ borderColor: C.line }}>
          <div className="text-4xl">{trash ? '🗑' : '📁'}</div>
          <p className="mt-2 text-[14px] font-bold" style={{ color: C.deep }}>{trash ? 'Trash is empty' : (f.q || f.topic || f.kind || f.from || f.to) ? 'No files match' : 'No files yet'}</p>
          {!trash && !f.q && <button type="button" className={`${btn} mt-3`} style={{ background: C.green, color: '#fff' }} onClick={() => setUploading(true)}>Upload the first files</button>}
        </div>
      )}

      {d?.files?.length > 0 && view === 'grid' && (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {d.files.map(file => (
            <li key={file.id} className="group rounded-2xl border bg-white overflow-hidden flex flex-col" style={{ borderColor: C.line }}>
              <button type="button" className="relative aspect-[4/3] grid place-items-center bg-[#F4F6F5] overflow-hidden"
                onClick={() => (file.previewable ? open(file, 'view') : open(file, 'download'))} aria-label={`${file.previewable ? 'Preview' : 'Download'} ${file.title}`}>
                {file.thumb_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={file.thumb_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                  : <span className="text-5xl" aria-hidden="true">{KINDS[kindOf(file.extension)].icon}</span>}
                <span className="absolute left-2 top-2 rounded-md bg-white/90 px-1.5 py-0.5 text-[10.5px] font-black uppercase" style={{ color: C.deep }}>{file.extension || 'file'}</span>
              </button>
              <div className="p-3 flex-1 flex flex-col">
                <div className="text-[13.5px] font-bold leading-snug line-clamp-2" style={{ color: C.ink }} title={file.title}>{file.title}</div>
                <div className="mt-1 text-[11.5px]" style={{ color: C.muted }}>
                  {[file.topic, fmtDate(file.document_date), fmtBytes(file.size_bytes)].filter(Boolean).join(' · ')}
                </div>
                <Actions file={file} trash={trash} isSuper={isSuper} open={open} edit={setEditing} trashIt={trashIt} restore={restore} destroy={destroy} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {d?.files?.length > 0 && view === 'list' && (
        <div className="overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: C.line }}>
          <table className="w-full min-w-[820px] text-[13px]">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider border-b" style={{ color: C.muted, borderColor: C.line }}>
              <th className="px-3 py-2.5">File</th><th className="px-3">Topic</th><th className="px-3">Document date</th><th className="px-3">Size</th><th className="px-3">Uploaded</th><th className="px-3 text-right">Actions</th>
            </tr></thead>
            <tbody>
              {d.files.map(file => (
                <tr key={file.id} className="border-b last:border-0" style={{ borderColor: '#F1F4F2' }}>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span aria-hidden="true">{KINDS[kindOf(file.extension)].icon}</span>
                      <div className="min-w-0">
                        <div className="font-bold truncate max-w-[320px]" style={{ color: C.ink }} title={file.title}>{file.title}</div>
                        <div className="text-[11.5px] truncate max-w-[320px]" style={{ color: C.muted }} title={file.original_name}>{file.original_name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3">{file.topic || <span style={{ color: C.muted }}>—</span>}</td>
                  <td className="px-3 whitespace-nowrap">{fmtDate(file.document_date) || <span style={{ color: C.muted }}>—</span>}</td>
                  <td className="px-3 whitespace-nowrap">{fmtBytes(file.size_bytes)}</td>
                  <td className="px-3 whitespace-nowrap" style={{ color: C.muted }}>{fmtDate(file.created_at)} · {file.uploaded_by_name}</td>
                  <td className="px-3 text-right whitespace-nowrap"><Actions inline file={file} trash={trash} isSuper={isSuper} open={open} edit={setEditing} trashIt={trashIt} restore={restore} destroy={destroy} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {d && pages > 1 && (
        <div className="mt-4 flex items-center gap-2 text-[13px]">
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Previous</button>
          <span style={{ color: C.muted }}>Page {page} of {pages} · {d.total} files</span>
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}

      {editing && <Editor file={editing} topics={topics} toast={toast} onClose={(changed) => { setEditing(null); if (changed) load(); }} />}
      {preview && <Preview {...preview} onClose={() => setPreview(null)} onDownload={() => open(preview.file, 'download')} />}
    </div>
  );
}

function Actions({ file, trash, isSuper, open, edit, trashIt, restore, destroy, inline }) {
  const a = 'font-bold underline text-[12.5px]';
  return (
    <div className={`${inline ? 'inline-flex' : 'mt-auto pt-2 flex'} flex-wrap gap-x-3 gap-y-1`}>
      {!trash && <>
        {file.previewable && <button type="button" className={a} style={{ color: C.green }} onClick={() => open(file, 'view')}>View</button>}
        <button type="button" className={a} style={{ color: C.green }} onClick={() => open(file, 'download')}>Download</button>
        <button type="button" className={a} style={{ color: C.green }} onClick={() => edit(file)}>Edit</button>
        <button type="button" className={a} style={{ color: '#8A2F2F' }} onClick={() => trashIt(file)}>Delete</button>
      </>}
      {trash && <>
        <button type="button" className={a} style={{ color: C.green }} onClick={() => restore(file)}>Restore</button>
        {isSuper && <button type="button" className={a} style={{ color: '#8A2F2F' }} onClick={() => destroy(file)}>Delete forever</button>}
      </>}
    </div>
  );
}

/* ── Upload: choose/drop files, optional shared topic/date, per-file titles ── */
function Uploader({ topics, toast, onClose }) {
  const [items, setItems] = useState([]);    // { key, file, title, status, progress, error }
  const [shared, setShared] = useState({ topic: '', document_date: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [done, setDone] = useState(0);
  const inputRef = useRef(null);

  const add = (list) => {
    const next = [];
    for (const file of Array.from(list || [])) {
      let error = null;
      if (isBlocked(file.name)) error = `.${extOf(file.name)} files (programs/scripts) cannot be stored`;
      else if (file.size > MAX_FILE_BYTES) error = `Over ${MAX_FILE_BYTES / 1048576} MB`;
      else if (!file.size) error = 'Empty file';
      next.push({ key: `${file.name}-${file.size}-${Math.random()}`, file, title: titleFromName(file.name), status: error ? 'error' : 'ready', progress: 0, error });
    }
    setItems(s => [...s, ...next].slice(0, MAX_FILES_PER_BATCH));
  };
  const setItem = (key, patch) => setItems(s => s.map(i => (i.key === key ? { ...i, ...patch } : i)));

  const start = async () => {
    setBusy(true);
    let ok = 0;
    for (const it of items) {
      if (it.status !== 'ready') continue;
      try {
        setItem(it.key, { status: 'uploading', progress: 0 });
        const u = await aPost('/api/admin/files/upload-url', { name: it.file.name, size: it.file.size, type: it.file.type });
        if (!u?.ok) throw new Error(u?.message || 'Could not start the upload.');
        await putFile(u.uploadUrl, it.file, (p) => setItem(it.key, { progress: p }));
        const r = await aPost('/api/admin/files', {
          path: u.path, original_name: it.file.name, mime_type: it.file.type, title: it.title,
          topic: shared.topic, document_date: shared.document_date, notes: shared.notes,
        });
        if (!r?.ok) throw new Error(r?.message || 'Could not save the file.');
        setItem(it.key, { status: 'done', progress: 1 });
        ok++;
      } catch (e) {
        setItem(it.key, { status: 'error', error: e.message });
      }
    }
    setDone(n => n + ok);
    setBusy(false);
    if (ok) toast?.(`${ok} file${ok === 1 ? '' : 's'} uploaded.`);
  };

  const ready = items.filter(i => i.status === 'ready').length;
  return (
    <section className="mb-5 rounded-2xl border bg-white p-5" style={{ borderColor: C.gold }}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>Upload files</h3>
        <button type="button" className="text-[13px] font-bold underline" style={{ color: C.muted }} disabled={busy} onClick={() => onClose(done > 0)}>Close</button>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        className="mt-3 rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer"
        style={{ borderColor: drag ? C.gold : C.line, background: drag ? 'rgba(200,154,43,.06)' : '#FAFBFA' }}
        onClick={() => inputRef.current?.click()} role="button" tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}>
        <div className="text-3xl" aria-hidden="true">⬆</div>
        <p className="mt-1 text-[13.5px] font-bold" style={{ color: C.deep }}>Drop files here, or click to choose</p>
        <p className="text-[12px]" style={{ color: C.muted }}>PDF, JPG, PNG, Word, Excel, PowerPoint, ZIP, audio, video… up to {MAX_FILE_BYTES / 1048576} MB each, {MAX_FILES_PER_BATCH} at a time.</p>
        <input ref={inputRef} type="file" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>

      {items.length > 0 && (
        <>
          <div className="mt-4 grid sm:grid-cols-3 gap-3">
            <label className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Topic (optional)</span>
              <input className={input} style={{ borderColor: C.line }} list="tnr-file-topics" value={shared.topic} maxLength={80}
                onChange={e => setShared(s => ({ ...s, topic: e.target.value }))} placeholder="e.g. Meeting minutes, Finance, Events" />
              <datalist id="tnr-file-topics">{topics.map(t => <option key={t.topic} value={t.topic} />)}</datalist>
            </label>
            <label className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Document date (optional)</span>
              <input type="date" className={input} style={{ borderColor: C.line }} value={shared.document_date} onChange={e => setShared(s => ({ ...s, document_date: e.target.value }))} />
            </label>
            <label className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Notes (optional)</span>
              <input className={input} style={{ borderColor: C.line }} value={shared.notes} maxLength={2000} onChange={e => setShared(s => ({ ...s, notes: e.target.value }))} />
            </label>
          </div>
          <p className="mt-1 text-[11.5px]" style={{ color: C.muted }}>Topic, date and notes apply to every file in this batch; each can be changed later with Edit.</p>

          <ul className="mt-3 divide-y" style={{ borderColor: C.line }}>
            {items.map(it => (
              <li key={it.key} className="py-2 flex flex-wrap items-center gap-2">
                <span aria-hidden="true">{KINDS[kindOf(extOf(it.file.name))].icon}</span>
                <input className={`${input} flex-1 min-w-[180px] !py-1.5`} style={{ borderColor: C.line }} value={it.title} disabled={it.status !== 'ready'}
                  onChange={e => setItem(it.key, { title: e.target.value })} aria-label={`Title for ${it.file.name}`} maxLength={200} />
                <span className="text-[11.5px] w-20 text-right" style={{ color: C.muted }}>{fmtBytes(it.file.size)}</span>
                <span className="w-40 text-[12px]">
                  {it.status === 'ready' && <span style={{ color: C.muted }}>Ready</span>}
                  {it.status === 'uploading' && (
                    <span className="block h-2 rounded-full bg-[#EEF2EF] overflow-hidden" aria-label={`Uploading ${Math.round(it.progress * 100)}%`}>
                      <span className="block h-full" style={{ width: `${Math.round(it.progress * 100)}%`, background: C.green }} />
                    </span>
                  )}
                  {it.status === 'done' && <span className="font-bold" style={{ color: C.green }}>✓ Saved</span>}
                  {it.status === 'error' && <span className="font-bold" style={{ color: '#8A2F2F' }}>✕ {it.error}</span>}
                </span>
                {it.status !== 'uploading' && it.status !== 'done' && (
                  <button type="button" aria-label={`Remove ${it.file.name}`} className="px-1.5 text-[16px]" style={{ color: '#8A2F2F' }}
                    onClick={() => setItems(s => s.filter(x => x.key !== it.key))}>×</button>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={busy || !ready} onClick={start}>
              {busy ? 'Uploading…' : `Upload ${ready} file${ready === 1 ? '' : 's'}`}
            </button>
            {done > 0 && !busy && <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => onClose(true)}>Done</button>}
          </div>
        </>
      )}
    </section>
  );
}

function Editor({ file, topics, toast, onClose }) {
  const [v, setV] = useState({ title: file.title, topic: file.topic || '', document_date: file.document_date || '', notes: file.notes || '' });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await aPatch(`/api/admin/files/${file.id}`, v);
    setBusy(false);
    if (!r?.ok) { toast?.(r?.message || 'Could not save.', 'err'); return; }
    toast?.('Saved.'); onClose(true);
  };
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Edit file details"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(false); }}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-5 space-y-3">
        <h3 className="text-[16px] font-black" style={{ color: C.deep }}>Edit file details</h3>
        <p className="text-[12px] truncate" style={{ color: C.muted }} title={file.original_name}>{file.original_name} · {fmtBytes(file.size_bytes)} · uploaded {fmtDate(file.created_at)} by {file.uploaded_by_name}</p>
        <label className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Title</span>
          <input className={input} style={{ borderColor: C.line }} value={v.title} maxLength={200} onChange={e => setV(s => ({ ...s, title: e.target.value }))} autoFocus /></label>
        <label className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Topic</span>
          <input className={input} style={{ borderColor: C.line }} list="tnr-file-topics-edit" value={v.topic} maxLength={80} onChange={e => setV(s => ({ ...s, topic: e.target.value }))} />
          <datalist id="tnr-file-topics-edit">{topics.map(t => <option key={t.topic} value={t.topic} />)}</datalist></label>
        <label className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Document date</span>
          <input type="date" className={input} style={{ borderColor: C.line }} value={v.document_date} onChange={e => setV(s => ({ ...s, document_date: e.target.value }))} /></label>
        <label className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Notes</span>
          <textarea className={input} style={{ borderColor: C.line }} rows={3} value={v.notes} maxLength={2000} onChange={e => setV(s => ({ ...s, notes: e.target.value }))} /></label>
        <div className="flex gap-2">
          <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={busy || !v.title.trim()} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => onClose(false)}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function Preview({ file, url, onClose, onDownload }) {
  const kind = kindOf(file.extension);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] bg-black/70 p-3 sm:p-6 flex flex-col" role="dialog" aria-modal="true" aria-label={`Preview of ${file.title}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mx-auto w-full max-w-5xl flex items-center justify-between gap-2 text-white mb-2">
        <div className="min-w-0">
          <div className="font-bold truncate">{file.title}</div>
          <div className="text-[12px] text-white/70">{[file.topic, fmtDate(file.document_date), fmtBytes(file.size_bytes)].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button type="button" onClick={onDownload} className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold">Download</button>
          <button type="button" onClick={onClose} className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold" autoFocus>Close</button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-5xl flex-1 min-h-0 rounded-xl bg-white overflow-hidden grid place-items-center">
        {kind === 'image' && <img src={url} alt={file.title} className="max-h-full max-w-full object-contain" /> /* eslint-disable-line @next/next/no-img-element */}
        {(file.extension === 'pdf' || file.extension === 'txt') && <iframe src={url} title={file.title} className="w-full h-full" />}
        {kind === 'video' && <video src={url} controls className="max-h-full max-w-full" />}
        {kind === 'audio' && <audio src={url} controls className="w-4/5" />}
      </div>
      {file.notes && <p className="mx-auto w-full max-w-5xl mt-2 text-[13px] text-white/85">{file.notes}</p>}
    </div>
  );
}
