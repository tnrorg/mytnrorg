'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { aGet, aPost, aPatch, aDel } from './adminApi';
import MediaUpload from './MediaUpload';
import {
  CLASSIFICATIONS, STATUSES, EDITABLE_STATUSES, validateDataset, derive, fmtInt, fmt1, disclaimer,
} from '@/lib/population';

/* Population Management — Roundu population datasets.
 *
 *   List      every dataset, newest first: status, who submitted and reviewed
 *             it, totals. Published ones stay listed forever as history.
 *   Editor    a draft's source description and its figures, one row per
 *             Union Council, with the checks running as you type.
 *   Review    submit → a DIFFERENT admin approves (and it is published and
 *             becomes current) or rejects with a note.
 *
 * Published figures are never edited. To correct or update them, start a new
 * dataset ("New revision" copies the current figures into a draft). The
 * poster, its publication permission and supporting documents can be added
 * to a published dataset at any time, because they do not change the figures.
 */

const C = { deep: '#0A3D2C', green: '#176B49', gold: '#C89A2B', ink: '#15231D', muted: '#5A6660', line: '#E7EAE8' };
const TONES = {
  gray:  { bg: '#F1F4F2', fg: '#4A554E' },
  amber: { bg: 'rgba(200,154,43,.16)', fg: '#7A5C10' },
  green: { bg: 'rgba(23,107,73,.12)', fg: '#176B49' },
  red:   { bg: 'rgba(170,60,60,.10)', fg: '#8A2F2F' },
};
const input = 'w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-[#C89A2B]';
const btn = 'rounded-lg px-3.5 py-2 text-[13px] font-bold disabled:opacity-50';
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

function Pill({ status, current }) {
  const s = STATUSES[status] || STATUSES.draft;
  const t = TONES[s.tone];
  return (
    <span className="inline-flex gap-1.5">
      <span className="rounded-lg px-2 py-0.5 text-[10.5px] font-black uppercase tracking-wider" style={{ background: t.bg, color: t.fg }}>{s.label}</span>
      {current && <span className="rounded-lg px-2 py-0.5 text-[10.5px] font-black uppercase tracking-wider" style={{ background: C.deep, color: '#fff' }}>Current</span>}
    </span>
  );
}

const blankRow = (uc) => ({ source_uc_name: uc ? uc.name.replace(/^UC\s+/i, '').replace(/\b\w/g, c => c.toUpperCase()).replace(/\B\w/g, c => c.toLowerCase()) : '', union_council_id: uc?.id || '', population: '', share_pct: '', area_km2: '', density: '', settlements: '' });

export default function PopulationTab({ toast }) {
  const [list, setList] = useState(null);
  const [ucs, setUcs] = useState([]);
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const r = await aGet('/api/admin/population');
    if (!r?.ok) { setErr(r?.message || 'Could not load population datasets.'); setList([]); return; }
    setErr(''); setList(r.datasets || []); setUcs(r.unionCouncils || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const current = list?.find(d => d.is_current);

  const newRevision = async () => {
    if (!current) { setCreating(true); return; }
    const r = await aPost('/api/admin/population', { copy_from: current.id, title: `${current.title} — revision` });
    if (!r?.ok) { toast?.(r?.message || 'Could not start a revision.', 'err'); return; }
    toast?.('Draft created from the current figures.');
    await load(); setOpenId(r.id);
  };

  if (openId) return <Editor id={openId} ucs={ucs} toast={toast} onClose={() => { setOpenId(null); load(); }} />;
  if (creating) return <Creator ucs={ucs} toast={toast} onDone={(id) => { setCreating(false); load(); if (id) setOpenId(id); }} />;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-black" style={{ color: C.deep }}>Population Statistics</h2>
          <p className="text-[13px]" style={{ color: C.muted }}>
            Datasets shown on <a href="/statistics/population" target="_blank" rel="noreferrer" className="font-bold underline">/statistics/population</a>.
            Nothing is public until a second administrator approves it.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => setCreating(true)}>New blank dataset</button>
          <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} onClick={newRevision} disabled={!list}>
            {current ? 'New revision of current' : 'New dataset'}
          </button>
        </div>
      </div>

      {err && <p className="mb-3 rounded-xl px-4 py-3 text-[13.5px]" style={{ background: 'rgba(170,60,60,.09)', color: '#8A2F2F' }}>{err}</p>}
      {!list && <p className="text-[14px] text-gray-500">Loading…</p>}
      {list && !list.length && !err && <p className="rounded-xl px-4 py-3 text-[13.5px]" style={{ background: '#F6F8F7', color: C.muted }}>No datasets yet.</p>}

      {list?.map(d => (
        <button key={d.id} type="button" onClick={() => setOpenId(d.id)}
          className="mb-3 block w-full rounded-2xl border bg-white p-4 text-left hover:border-[#C89A2B]" style={{ borderColor: C.line }}>
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-[15px]" style={{ color: C.ink }}>{d.title}</b>
            <span className="text-[12px] text-gray-500">{d.reference_year} · {CLASSIFICATIONS[d.classification]?.label}</span>
            <span className="ml-auto"><Pill status={d.status} current={d.is_current} /></span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]" style={{ color: C.muted }}>
            <span>Population <b style={{ color: C.ink }}>{fmtInt(d.totals?.population)}</b></span>
            <span>{d.totals?.ucs || 0} UCs</span>
            {d.totals?.area_km2 !== null && <span>{fmtInt(d.totals?.area_km2)} km²</span>}
            {d.totals?.settlements !== null && <span>{d.totals?.settlements} settlements</span>}
            <span>Created by {d.created_by_name || '—'}</span>
            {d.submitted_by_name && <span>Submitted by {d.submitted_by_name}</span>}
            {d.reviewed_by_name && <span>Reviewed by {d.reviewed_by_name} · {when(d.reviewed_at)}</span>}
          </div>
        </button>
      ))}
    </div>
  );
}

/* ── New dataset: the source description first, then the figures ─────────── */
function Creator({ ucs, toast, onDone }) {
  const [m, setM] = useState({ title: '', reference_year: new Date().getFullYear(), classification: 'projection', source_organization: '', prepared_by: '', methodology: '' });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await aPost('/api/admin/population', { ...m, figures: ucs.map(blankRow).map(x => ({ ...x, population: 0 })) });
    setBusy(false);
    if (!r?.ok) { toast?.(r?.message || 'Could not create the dataset.', 'err'); return; }
    toast?.(r.message || 'Draft created.');
    onDone(r.id);
  };
  return (
    <div className="mx-auto max-w-3xl rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
      <h2 className="text-[18px] font-black" style={{ color: C.deep }}>New population dataset</h2>
      <p className="mt-1 text-[12.5px]" style={{ color: C.muted }}>Starts as a draft with one row for each TNR Union Council. Enter the figures on the next screen.</p>
      <Meta m={m} set={setM} />
      <div className="mt-4 flex gap-2">
        <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={busy} onClick={save}>{busy ? 'Creating…' : 'Create draft'}</button>
        <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => onDone(null)}>Cancel</button>
      </div>
    </div>
  );
}

/* Defined at module level, not inside Meta: a component declared during
   render is a new type every render, which remounts the input and drops
   focus after each keystroke. */
function L({ label, children, wide }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>{label}</span>{children}</label>
  );
}

function Meta({ m, set, locked }) {
  const f = (k) => (e) => set(s => ({ ...s, [k]: e.target.value }));
  return (
    <div className="mt-4 grid sm:grid-cols-2 gap-3">
      <L label="Title" wide><input className={input} style={{ borderColor: C.line }} value={m.title || ''} onChange={f('title')} disabled={locked} maxLength={200} /></L>
      <L label="Reference year"><input className={input} style={{ borderColor: C.line }} type="number" min={1900} max={2100} value={m.reference_year || ''} onChange={f('reference_year')} disabled={locked} /></L>
      <L label="Data classification">
        <select className={input} style={{ borderColor: C.line }} value={m.classification || 'projection'} onChange={f('classification')} disabled={locked}>
          {Object.entries(CLASSIFICATIONS).map(([k, c]) => <option key={k} value={k}>{c.long}</option>)}
        </select>
      </L>
      <L label="Source organisation"><input className={input} style={{ borderColor: C.line }} value={m.source_organization || ''} onChange={f('source_organization')} disabled={locked} /></L>
      <L label="Prepared by"><input className={input} style={{ borderColor: C.line }} value={m.prepared_by || ''} onChange={f('prepared_by')} disabled={locked} /></L>
      {'prepared_on' in m && <L label="Prepared on"><input className={input} style={{ borderColor: C.line }} type="date" value={m.prepared_on || ''} onChange={f('prepared_on')} disabled={locked} /></L>}
      <L label="Methodology — how the figures were produced" wide>
        <textarea className={input} style={{ borderColor: C.line }} rows={4} value={m.methodology || ''} onChange={f('methodology')} disabled={locked} maxLength={5000} />
      </L>
    </div>
  );
}

/* ── One dataset ─────────────────────────────────────────────────────────── */
function Editor({ id, ucs, toast, onClose }) {
  const [d, setD] = useState(null);
  const [meta, setMeta] = useState(null);
  const [rows, setRows] = useState([]);
  const [printed, setPrinted] = useState({});
  const [docs, setDocs] = useState([]);
  const [poster, setPoster] = useState({ url: '', data: null, public: false });
  const [newDoc, setNewDoc] = useState({ label: '', url: '', data: null });
  const [busy, setBusy] = useState('');
  const [dirty, setDirty] = useState(false);
  const [problems, setProblems] = useState(null);

  const adopt = (r) => {
    setD(r);
    const ds = r.dataset;
    setMeta({ title: ds.title, reference_year: ds.reference_year, classification: ds.classification, source_organization: ds.source_organization,
      prepared_by: ds.prepared_by || '', prepared_on: ds.prepared_on || '', methodology: ds.methodology || '', notes: ds.notes || '' });
    setRows(r.figures.map(f => ({ ...f, union_council_id: f.union_council_id || '' })));
    setPrinted(ds.printed_totals || {});
    setDocs(ds.documents || []);
    setPoster({ url: ds.poster_url || '', data: null, public: !!ds.poster_public });
    setDirty(false);
  };
  const load = useCallback(async () => {
    const r = await aGet(`/api/admin/population/${id}`);
    if (!r?.ok) { toast?.(r?.message || 'Could not open the dataset.', 'err'); onClose(); return; }
    adopt(r);
  }, [id, toast, onClose]);
  useEffect(() => { load(); }, [load]);

  const ds = d?.dataset;
  const editable = ds && EDITABLE_STATUSES.includes(ds.status);
  // The same checks the server applies, live.
  const check = useMemo(() => (meta ? validateDataset({ ...meta, printed_totals: printed }, rows) : null), [meta, rows, printed]);
  const { totals } = useMemo(() => derive(rows), [rows]);
  if (!d || !meta) return <p className="text-[14px] text-gray-500">Loading…</p>;

  const setMetaD = (fn) => { setMeta(fn); setDirty(true); };
  const cell = (i, k) => (e) => { const v = e.target.value; setRows(rs => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r))); setDirty(true); };

  const save = async () => {
    setBusy('save');
    const body = editable
      ? { ...meta, printed_totals: printed, figures: rows, documents: docs, poster_url: poster.url || null, poster_public: poster.public, poster_data: poster.data || undefined }
      : { notes: undefined, documents: docs, poster_url: poster.url || null, poster_public: poster.public, poster_data: poster.data || undefined };
    if (newDoc.data) { body.document_data = newDoc.data; body.document_label = newDoc.label || 'Source document'; }
    const r = await aPatch(`/api/admin/population/${id}`, body);
    setBusy('');
    if (!r?.ok) { toast?.(r?.message || 'Could not save.', 'err'); return; }
    adopt(r); setNewDoc({ label: '', url: '', data: null }); toast?.('Saved.');
  };
  const act = async (action) => {
    let note = '';
    if (action === 'reject') { note = window.prompt('Why is it being rejected? (shown to the submitter)') || ''; if (!note.trim()) return; }
    if (action === 'approve' && !window.confirm(`Publish “${ds.title}”? It becomes the current population dataset on the public page. Its figures can never be edited afterwards.`)) return;
    if (action === 'archive' && !window.confirm('Archive this dataset? It is removed from the public history; its figures are kept.')) return;
    if (dirty && !window.confirm('You have unsaved changes. Continue without saving them?')) return;
    setBusy(action); setProblems(null);
    const r = await aPost(`/api/admin/population/${id}`, { action, note });
    setBusy('');
    if (!r?.ok) { setProblems(r?.errors ? { message: r.message, errors: r.errors } : null); toast?.(r?.message || 'That did not work.', 'err'); return; }
    adopt(r); toast?.(r.message || 'Done.');
  };
  const remove = async () => {
    if (!window.confirm('Delete this draft and its figures permanently?')) return;
    const r = await aDel(`/api/admin/population/${id}`);
    if (!r?.ok) { toast?.(r?.message || 'Could not delete.', 'err'); return; }
    toast?.('Draft deleted.'); onClose();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onClose} className={btn} style={{ background: '#F1F4F2', color: C.deep }}>← All datasets</button>
        <h2 className="text-[18px] font-black" style={{ color: C.deep }}>{ds.title}</h2>
        <Pill status={ds.status} current={ds.is_current} />
      </div>

      {ds.review_note && (
        <p className="rounded-xl px-4 py-3 text-[13px]" style={{ background: TONES.amber.bg, color: TONES.amber.fg }}>
          Review note from {ds.reviewed_by_name || 'reviewer'}: {ds.review_note}
        </p>
      )}
      {!editable && (
        <p className="rounded-xl px-4 py-3 text-[13px]" style={{ background: '#F6F8F7', color: C.muted }}>
          {ds.status === 'submitted' ? 'Awaiting review — figures are frozen until it is approved, rejected or withdrawn.'
            : 'Published figures are permanent. To revise them, start a new revision from the dataset list. The poster and supporting documents below can still be updated.'}
        </p>
      )}

      <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>Source & methodology</h3>
        <Meta m={meta} set={setMetaD} locked={!editable} />
        <div className="mt-3 grid sm:grid-cols-4 gap-3">
          {[['population', 'Printed total population'], ['area_km2', 'Printed total area (km²)'], ['density', 'Printed overall density'], ['settlements', 'Printed total settlements']].map(([k, l]) => (
            <label key={k} className="block"><span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>{l}</span>
              <input className={input} style={{ borderColor: C.line }} inputMode="decimal" value={printed[k] ?? ''} disabled={!editable}
                onChange={e => { setPrinted(p => ({ ...p, [k]: e.target.value })); setDirty(true); }} /></label>
          ))}
        </div>
        <p className="mt-1.5 text-[11.5px]" style={{ color: C.muted }}>Totals as printed in the source document. The rows are checked against them.</p>
      </section>

      <section className="rounded-2xl border bg-white p-5 overflow-x-auto" style={{ borderColor: C.line }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-black" style={{ color: C.deep }}>Figures by Union Council</h3>
          {editable && (
            <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }}
              onClick={() => { setRows(rs => [...rs, blankRow(null)]); setDirty(true); }}>+ Add row</button>
          )}
        </div>
        <table className="mt-3 w-full min-w-[900px] text-[13px]">
          <thead>
            <tr className="text-left text-[11.5px] uppercase tracking-wider" style={{ color: C.muted }}>
              <th className="py-1.5 pr-2">Name in source</th><th className="pr-2">TNR Union Council</th><th className="pr-2 text-right">Population</th>
              <th className="pr-2 text-right">Share %</th><th className="pr-2 text-right">Area km²</th><th className="pr-2 text-right">Density</th>
              <th className="pr-2 text-right">Settlements</th><th className="pr-2 text-right">Calc. share / density</th>{editable && <th />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const der = derive(rows).rows[i];
              const n = (k, w = 'w-24') => (
                <input className={`${input} ${w} text-right`} style={{ borderColor: C.line }} inputMode="decimal" value={r[k] ?? ''} onChange={cell(i, k)} disabled={!editable} />
              );
              return (
                <tr key={r.id || i} className="border-t" style={{ borderColor: '#F1F4F2' }}>
                  <td className="py-1.5 pr-2"><input className={`${input} w-40`} style={{ borderColor: C.line }} value={r.source_uc_name || ''} onChange={cell(i, 'source_uc_name')} disabled={!editable} maxLength={119} /></td>
                  <td className="pr-2">
                    <select className={`${input} w-44`} style={{ borderColor: C.line }} value={r.union_council_id || ''} onChange={cell(i, 'union_council_id')} disabled={!editable}>
                      <option value="">— not linked —</option>
                      {ucs.map(u => <option key={u.id} value={u.id}>{u.name}{u.name_local ? ` (${u.name_local})` : ''}</option>)}
                    </select>
                  </td>
                  <td className="pr-2 text-right">{n('population', 'w-28')}</td>
                  <td className="pr-2 text-right">{n('share_pct', 'w-20')}</td>
                  <td className="pr-2 text-right">{n('area_km2')}</td>
                  <td className="pr-2 text-right">{n('density', 'w-20')}</td>
                  <td className="pr-2 text-right">{n('settlements', 'w-20')}</td>
                  <td className="pr-2 text-right tabular-nums text-[12px]" style={{ color: C.muted }}>
                    {der?.share_calc === null ? '—' : `${fmt1(der.share_calc)}%`} / {der?.density_calc === null ? '—' : fmt1(der.density_calc)}
                  </td>
                  {editable && (
                    <td><button type="button" aria-label={`Remove ${r.source_uc_name || 'row'}`} className="px-2 text-[16px]" style={{ color: '#8A2F2F' }}
                      onClick={() => { setRows(rs => rs.filter((_, j) => j !== i)); setDirty(true); }}>×</button></td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t font-black" style={{ borderColor: C.line, color: C.deep }}>
              <td className="py-2" colSpan={2}>Total ({totals.ucs} UCs)</td>
              <td className="pr-2 text-right tabular-nums">{fmtInt(totals.population)}</td>
              <td />
              <td className="pr-2 text-right tabular-nums">{totals.area_km2 === null ? '—' : fmtInt(totals.area_km2)}</td>
              <td className="pr-2 text-right tabular-nums">{totals.density === null ? '—' : fmt1(totals.density)}</td>
              <td className="pr-2 text-right tabular-nums">{totals.settlements ?? '—'}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </section>

      {check && (
        <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
          <h3 className="text-[15px] font-black" style={{ color: C.deep }}>Checks</h3>
          {check.errors.length === 0 && <p className="mt-2 text-[13px]" style={{ color: C.green }}>✓ No blocking problems. Totals: {fmtInt(check.totals.population)} people, {fmtInt(check.totals.area_km2)} km², {check.totals.settlements ?? '—'} settlements.</p>}
          {check.errors.map(e => <p key={e} className="mt-1 text-[13px]" style={{ color: '#8A2F2F' }}>✕ {e}</p>)}
          {check.warnings.map(w => <p key={w} className="mt-1 text-[13px]" style={{ color: '#7A5C10' }}>! {w}</p>)}
          {problems && <div className="mt-2 rounded-xl px-3 py-2 text-[12.5px]" style={{ background: TONES.red.bg, color: TONES.red.fg }}>{problems.message} {problems.errors.join(' ')}</div>}
          <p className="mt-2 text-[11.5px]" style={{ color: C.muted }}>Public label: “{disclaimer({ ...meta, reference_year: Number(meta.reference_year) })}”</p>
        </section>
      )}

      <section className="rounded-2xl border bg-white p-5 space-y-4" style={{ borderColor: C.line }}>
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>GIS poster & supporting documents</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Atlas poster (image)</span>
            <MediaUpload folder="documents" accept="image/*" value={poster.url}
              onChange={({ data, url }) => { setPoster(p => ({ ...p, data, url: url || p.url })); setDirty(true); }}
              onError={(msg) => toast?.(msg, 'err')} label="Choose poster image" />
            {poster.url && <a href={poster.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[12.5px] font-bold underline" style={{ color: C.green }}>Open current poster</a>}
            <label className="mt-2 flex items-start gap-2 text-[13px]" style={{ color: C.ink }}>
              <input type="checkbox" checked={poster.public} onChange={e => { setPoster(p => ({ ...p, public: e.target.checked })); setDirty(true); }} className="mt-0.5" />
              <span>Publication of this poster on the website has been authorised by its author. <span style={{ color: C.muted }}>Unticked, it is kept here but not shown publicly.</span></span>
            </label>
          </div>
          <div>
            <span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>Supporting documents</span>
            <ul className="space-y-1 text-[13px]">
              {docs.map((x, i) => (
                <li key={x.url} className="flex items-center gap-2">
                  <a href={x.url} target="_blank" rel="noreferrer" className="font-bold underline truncate" style={{ color: C.green }}>{x.label}</a>
                  <button type="button" className="text-[12px]" style={{ color: '#8A2F2F' }} onClick={() => { setDocs(ds2 => ds2.filter((_, j) => j !== i)); setDirty(true); }}>remove</button>
                </li>
              ))}
              {!docs.length && <li style={{ color: C.muted }}>None attached.</li>}
            </ul>
            <div className="mt-2 grid gap-2">
              <input className={input} style={{ borderColor: C.line }} placeholder="Document name" value={newDoc.label} onChange={e => setNewDoc(n => ({ ...n, label: e.target.value }))} />
              <div className="flex gap-2">
                <input className={input} style={{ borderColor: C.line }} placeholder="https:// link to the document" value={newDoc.url} onChange={e => setNewDoc(n => ({ ...n, url: e.target.value }))} />
                <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={!/^https?:\/\//.test(newDoc.url)}
                  onClick={() => { setDocs(ds2 => [...ds2, { label: newDoc.label || 'Source document', url: newDoc.url.trim() }]); setNewDoc({ label: '', url: '', data: null }); setDirty(true); }}>Add link</button>
              </div>
              <MediaUpload folder="documents" accept="application/pdf,image/*" value=""
                onChange={({ data, url }) => {
                  if (url) { setDocs(ds2 => [...ds2, { label: newDoc.label || 'Source document', url }]); setNewDoc({ label: '', url: '', data: null }); }
                  else setNewDoc(n => ({ ...n, data }));
                  setDirty(true);
                }}
                onError={(msg) => toast?.(msg, 'err')} label="…or upload a file" />
            </div>
          </div>
        </div>
      </section>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-2xl border bg-white/95 p-3 shadow-lg backdrop-blur" style={{ borderColor: C.line }}>
        <button type="button" className={btn} style={{ background: C.deep, color: '#fff' }} disabled={!!busy} onClick={save}>{busy === 'save' ? 'Saving…' : dirty ? 'Save changes' : 'Save'}</button>
        {editable && <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={!!busy || dirty || !check?.ok} onClick={() => act('submit')}
          title={dirty ? 'Save first' : !check?.ok ? 'Fix the problems listed under Checks' : ''}>Submit for review</button>}
        {ds.status === 'submitted' && <>
          <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={!!busy} onClick={() => act('approve')}>Approve & publish</button>
          <button type="button" className={btn} style={{ background: TONES.red.bg, color: TONES.red.fg }} disabled={!!busy} onClick={() => act('reject')}>Reject…</button>
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={!!busy} onClick={() => act('withdraw')}>Withdraw</button>
        </>}
        {ds.status === 'published' && !ds.is_current && <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={!!busy} onClick={() => act('archive')}>Archive</button>}
        {editable && <button type="button" className={`${btn} ml-auto`} style={{ color: '#8A2F2F' }} disabled={!!busy} onClick={remove}>Delete draft</button>}
      </div>

      <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>History</h3>
        <ul className="mt-2 space-y-1 text-[12.5px]" style={{ color: C.ink }}>
          {d.log.map((l, i) => (
            <li key={i}><span style={{ color: C.muted }}>{when(l.created_at)}</span> · <b>{l.action}</b> by {l.admin_name || '—'}{l.note ? ` — ${l.note}` : ''}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
