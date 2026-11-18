'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { aGet, aPost, aPatch, aDel } from './adminApi';
import {
  PURPOSES, PURPOSE_KEYS, STATUSES, BASIS, TOKENS, DEFAULT_TEMPLATES, composeLetter, validateLetter, letterModel,
  fmtDate, fileName, relationFor,
} from '@/lib/endorsements';
import { modelToSvg, layoutToSvg, layoutToJpg, saveBlob } from '@/components/documents/letterClient';
import { qrMatrix } from '@/lib/documents/qrMatrix';
import { contactFrom } from '@/lib/certificateDefaults';

// The pale "SAMPLE" code in a draft preview. It points at a page that verifies
// nothing; the real code is generated from a fresh secret token on approval.
const SAMPLE_QR = qrMatrix('https://www.mytnr.org/verify/document/sample');

/* Upload / replace a signatory's signature. Reads the file in the browser and
   sends it as a data URL; the server checks the type (PNG/JPEG) and size
   (≤ 2 MB) and stores it. A transparent PNG looks best on the letter. */
function SignatureUpload({ signatory, fallback, onSaved, toast, compact, readOnly }) {
  const [file, setFile] = useState(null);   // { data, name }
  const [busy, setBusy] = useState(false);
  const current = signatory?.signature_url || fallback || '/signature.png';
  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\/(png|jpeg)$/.test(f.type)) { toast?.('Choose a PNG or JPG image of the signature.', 'err'); return; }
    if (f.size > 2 * 1024 * 1024) { toast?.('The signature image must be under 2 MB.', 'err'); return; }
    const fr = new FileReader();
    fr.onload = () => setFile({ data: fr.result, name: f.name });
    fr.readAsDataURL(f);
  };
  const save = async () => {
    if (!file || !signatory) return;
    setBusy(true);
    const r = await aPost('/api/admin/endorsements/signatories', {
      id: signatory.id, display_name: signatory.display_name, title: signatory.title,
      org_line: signatory.org_line, active: signatory.active !== false, signature_data: file.data,
    });
    setBusy(false);
    if (!r?.ok) { toast?.(r?.message || 'Could not upload the signature.', 'err'); return; }
    setFile(null); toast?.('Signature uploaded.'); onSaved?.(r.signatory);
  };
  return (
    <div className={`flex flex-wrap items-center gap-3 ${compact ? '' : 'rounded-xl p-3'}`} style={compact ? undefined : { background: '#F8FAF8' }}>
      <div className="grid place-items-center w-36 h-16 rounded-lg border bg-white overflow-hidden" style={{ borderColor: C.line }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={file?.data || current} alt={`Signature of ${signatory?.display_name || 'the signatory'}`} className="max-h-14 max-w-[8.5rem] object-contain" />
      </div>
      <div className="text-[12px] flex-1 min-w-[160px]" style={{ color: C.muted }}>
        {file ? <>New signature <b style={{ color: C.ink }}>{file.name}</b> — not saved yet.</>
          : signatory?.signature_url ? 'Uploaded signature.' : 'No signature uploaded — the Membership Certificate’s signature is used.'}
      </div>
      {!readOnly && <label className={`${btn} cursor-pointer`} style={{ background: '#F1F4F2', color: C.deep }}>
        {signatory?.signature_url ? 'Replace signature' : 'Upload signature'}
        <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={pick} />
      </label>}
      {file && <>
        <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={busy} onClick={save}>{busy ? 'Uploading…' : 'Save signature'}</button>
        <button type="button" className={btn} style={{ color: C.deep }} onClick={() => setFile(null)}>Cancel</button>
      </>}
    </div>
  );
}

/* Documents → Endorsement Letters.
 *
 * Overview · Create · Drafts · Pending Approval · Issued · Rejected · Revoked
 * · Templates & Signatories · Verification & Audit.
 *
 * Everything this screen shows comes from the server, and every action is
 * re-checked there: who may approve (a SUPER ADMIN only), what may change
 * (nothing once submitted), what reaches the member (only an issued letter).
 * The buttons here simply follow the permissions the server reports.
 *
 * The signature printed on a letter is the chosen signatory's UPLOADED
 * signature (Templates & Signatories, or the Signature card in a letter);
 * without one, the Membership Certificate's signature is used.
 */

const C = { deep: '#0A3D2C', green: '#176B49', gold: '#C89A2B', ink: '#15231D', muted: '#5A6660', line: '#E7EAE8' };
const TONE = {
  gray: { bg: '#F1F4F2', fg: '#4A554E' }, amber: { bg: 'rgba(200,154,43,.16)', fg: '#7A5C10' },
  blue: { bg: 'rgba(37,99,235,.10)', fg: '#1E40AF' }, green: { bg: 'rgba(23,107,73,.12)', fg: '#176B49' },
  red: { bg: 'rgba(170,60,60,.10)', fg: '#8A2F2F' },
};
const input = 'w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-[#C89A2B] disabled:bg-[#F6F8F7]';
const btn = 'rounded-lg px-3.5 py-2 text-[13px] font-bold disabled:opacity-50';
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const LOGO = '/tnr-logo.png';

function Pill({ status }) {
  const s = STATUSES[status] || STATUSES.draft;
  const t = TONE[s.tone];
  return <span className="rounded-lg px-2 py-0.5 text-[10.5px] font-black uppercase tracking-wider whitespace-nowrap" style={{ background: t.bg, color: t.fg }}>{s.label}</span>;
}

function L({ label, hint, children, wide }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-[12px] font-bold" style={{ color: C.muted }}>{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11.5px]" style={{ color: C.muted }}>{hint}</span>}
    </label>
  );
}

const VIEWS = [
  ['overview', 'Overview'], ['create', 'Create New Letter'], ['draft', 'Drafts'], ['pending_approval', 'Pending Approval'],
  ['issued', 'Issued'], ['rejected', 'Rejected'], ['revoked', 'Revoked'], ['templates', 'Templates & Signatories'], ['audit', 'Verification & Audit'],
];

export default function EndorsementsTab({ toast }) {
  const [view, setView] = useState('overview');
  const [openId, setOpenId] = useState(null);
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');

  const loadStats = useCallback(async () => {
    const r = await aGet('/api/admin/endorsements?page=1');
    if (!r?.ok) { setErr(r?.message || 'Could not load endorsement letters.'); return; }
    setErr(''); setStats(r.stats);
  }, []);
  useEffect(() => { loadStats(); }, [loadStats]);

  if (openId) return <Editor id={openId} toast={toast} onClose={() => { setOpenId(null); loadStats(); }} onOpen={setOpenId} />;

  return (
    <div className="tnr-doc-light mx-auto max-w-6xl">
      <div className="mb-4">
        <div className="text-[11px] font-black uppercase tracking-[.18em]" style={{ color: C.gold }}>Documents</div>
        <h2 className="text-[20px] font-black" style={{ color: C.deep }}>Endorsement Letters</h2>
        <p className="text-[13px]" style={{ color: C.muted }}>
          Official endorsement and membership verification letters, issued in the Membership Certificate’s design and verifiable by QR code.
        </p>
      </div>
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {[...VIEWS.slice(0, 4), ...(stats?.approved ? [['approved', 'Approved — awaiting files']] : []), ...VIEWS.slice(4)].map(([k, label]) => {
          const n = stats ? { draft: stats.drafts, pending_approval: stats.pending, approved: stats.approved, rejected: stats.rejected, revoked: stats.revoked }[k] : null;
          return (
            <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)}
              className="rounded-xl px-3 py-1.5 text-[13px] font-bold whitespace-nowrap"
              style={view === k ? { background: C.green, color: '#fff' } : { background: '#F1F4F2', color: '#4A554E' }}>
              {label}{n ? ` (${n})` : ''}
            </button>
          );
        })}
      </div>
      {err && <p className="mb-3 rounded-xl px-4 py-3 text-[13.5px]" style={{ background: TONE.red.bg, color: TONE.red.fg }}>{err}</p>}

      {view === 'overview' && <Overview stats={stats} onOpen={setOpenId} go={setView} />}
      {view === 'create' && <Create toast={toast} onCreated={(id) => { loadStats(); setOpenId(id); }} />}
      {['draft', 'pending_approval', 'approved', 'issued', 'rejected', 'revoked'].includes(view) && <LetterList key={view} status={view} onOpen={setOpenId} toast={toast} />}
      {view === 'templates' && <Templates toast={toast} />}
      {view === 'audit' && <Audit />}
    </div>
  );
}

/* ── Overview ───────────────────────────────────────────────────────────── */
function Overview({ stats, onOpen, go }) {
  const cards = stats ? [
    ['Total letters issued', stats.issued, 'issued'], ['Pending approval', stats.pending, 'pending_approval'],
    ['Drafts', stats.drafts, 'draft'], ['Issued this month', stats.month, 'issued'],
    ['Rejected', stats.rejected, 'rejected'], ['Revoked', stats.revoked, 'revoked'],
  ] : [];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {!stats && <p className="text-[13px] text-gray-500">Loading…</p>}
        {cards.map(([label, n, v]) => (
          <button key={label} type="button" onClick={() => go(v)} className="rounded-2xl border bg-white p-4 text-left hover:border-[#C89A2B]" style={{ borderColor: C.line }}>
            <div className="text-3xl font-black tabular-nums" style={{ color: C.deep }}>{n}</div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider" style={{ color: C.muted }}>{label}</div>
          </button>
        ))}
      </div>
      {stats?.approved > 0 && (
        <button type="button" onClick={() => go('approved')} className="w-full text-left rounded-xl px-4 py-3 text-[13px]" style={{ background: TONE.blue.bg, color: TONE.blue.fg }}>
          {stats.approved} approved letter{stats.approved === 1 ? ' has' : 's have'} not finished issuing (the files could not be produced). Open and use “Retry issuance” →
        </button>
      )}
      <div>
        <h3 className="mb-2 text-[15px] font-black" style={{ color: C.deep }}>Recent letters</h3>
        <LetterList status="" onOpen={onOpen} compact />
      </div>
    </div>
  );
}

/* ── Create: member search → purpose ────────────────────────────────────── */
function Create({ toast, onCreated }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(null);
  const [purpose, setPurpose] = useState('general');
  const t = useRef(null);
  useEffect(() => {
    clearTimeout(t.current);
    if (q.trim().length < 2) { setList([]); return undefined; }
    t.current = setTimeout(async () => {
      setBusy(true);
      const r = await aGet(`/api/admin/endorsements/members?q=${encodeURIComponent(q.trim())}`);
      setBusy(false);
      setList(r?.ok ? r.members : []);
    }, 250);
    return () => clearTimeout(t.current);
  }, [q]);

  const create = async () => {
    setBusy(true);
    const r = await aPost('/api/admin/endorsements', { member_id: pick.id, purpose });
    setBusy(false);
    if (!r?.ok) { toast?.(r?.message || 'Could not create the draft.', 'err'); return; }
    toast?.(r.message || 'Draft created.');
    onCreated(r.id);
  };

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>1 · Choose the member</h3>
        <input className={`${input} mt-3`} style={{ borderColor: C.line }} value={q} onChange={e => setQ(e.target.value)}
          placeholder="Name, Membership ID, university, field, Union Council or village" aria-label="Search members" autoFocus />
        <ul className="mt-3 max-h-[380px] overflow-y-auto divide-y" style={{ borderColor: C.line }}>
          {busy && !list.length && <li className="py-2 text-[13px] text-gray-500">Searching…</li>}
          {!busy && q.trim().length >= 2 && !list.length && <li className="py-2 text-[13px] text-gray-500">No members match.</li>}
          {list.map(m => (
            <li key={m.id}>
              <button type="button" disabled={!m.eligible} onClick={() => setPick(m)}
                className="w-full py-2.5 px-2 text-left rounded-lg hover:bg-[#F6F8F7] disabled:opacity-60"
                style={pick?.id === m.id ? { background: 'rgba(200,154,43,.12)' } : undefined}>
                <div className="flex items-center gap-2">
                  <b className="text-[14px]" style={{ color: C.ink }}>{m.full_name}</b>
                  <span className="text-[12px] font-mono" style={{ color: C.muted }}>{m.membership_id}</span>
                  {!m.eligible && <span className="ml-auto rounded-md px-1.5 py-0.5 text-[10.5px] font-bold" style={{ background: TONE.red.bg, color: TONE.red.fg }}>{m.deleted_at ? 'Removed' : m.status} — not eligible</span>}
                </div>
                <div className="text-[12px]" style={{ color: C.muted }}>
                  {[m.village, m.union_council, m.category, m.university, m.field].filter(Boolean).join(' · ')}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>2 · Purpose</h3>
        {pick ? (
          <div className="mt-3 rounded-xl p-3 text-[13px]" style={{ background: '#F6F8F7' }}>
            <b style={{ color: C.ink }}>{pick.full_name}</b> · {pick.membership_id}<br />
            <span style={{ color: C.muted }}>{[pick.village, pick.union_council].filter(Boolean).join(', ') || 'No village / UC recorded'} · {pick.category} · {pick.status} · member since {fmtDate(pick.member_since)}</span>
          </div>
        ) : <p className="mt-3 text-[13px]" style={{ color: C.muted }}>Choose a member on the left.</p>}
        <div className="mt-4 grid sm:grid-cols-2 gap-2">
          {PURPOSE_KEYS.map(k => (
            <label key={k} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-[13px] cursor-pointer" style={{ borderColor: purpose === k ? C.gold : C.line, background: purpose === k ? 'rgba(200,154,43,.08)' : '#fff' }}>
              <input type="radio" name="purpose" checked={purpose === k} onChange={() => setPurpose(k)} />
              {PURPOSES[k].label}
            </label>
          ))}
        </div>
        {purpose === 'membership_verification' && <p className="mt-2 text-[12px]" style={{ color: C.muted }}>Confirms membership only — recommends nothing. Use this when the member just needs proof of registration.</p>}
        <button type="button" className={`${btn} mt-4`} style={{ background: C.green, color: '#fff' }} disabled={!pick || busy} onClick={create}>Create draft</button>
      </section>
    </div>
  );
}

/* ── Lists ──────────────────────────────────────────────────────────────── */
function LetterList({ status, onOpen, compact, toast }) {
  const [f, setF] = useState({ q: '', purpose: '', from: '', to: '', sort: status === 'issued' ? 'issued' : 'newest' });
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), sort: f.sort });
    if (status) p.set('status', status);
    for (const k of ['q', 'purpose', 'from', 'to']) if (f[k]) p.set(k, f[k]);
    const r = await aGet(`/api/admin/endorsements?${p}`);
    setD(r?.ok ? r : { letters: [], total: 0, pageSize: 25, error: r?.message });
  }, [status, page, f]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  const download = async (l, format) => {
    const r = await aGet(`/api/admin/endorsements/${l.id}/file?format=${format}`);
    if (r?.ok && r.url) { window.location.href = r.url; return; }
    if (format === 'jpg' && r?.fallback === 'layout') {
      const lay = await aGet(`/api/admin/endorsements/${l.id}/file?format=layout`);
      if (lay?.ok && lay.layout) {
        const blob = await layoutToJpg(lay.layout, lay.images);
        saveBlob(blob, fileName(l, { membership_id: l.membership_id }, 'jpg'));
        return;
      }
    }
    toast?.(r?.message || 'Download unavailable.', 'err');
  };

  const rows = compact ? (d?.letters || []).slice(0, 8) : d?.letters || [];
  const pages = d ? Math.max(1, Math.ceil(d.total / d.pageSize)) : 1;
  return (
    <div>
      {!compact && (
        <div className="mb-3 grid sm:grid-cols-5 gap-2">
          <input className={`${input} sm:col-span-2`} style={{ borderColor: C.line }} placeholder="Member name, Membership ID or reference"
            value={f.q} onChange={e => { setPage(1); setF(s => ({ ...s, q: e.target.value })); }} aria-label="Search letters" />
          <select className={input} style={{ borderColor: C.line }} value={f.purpose} onChange={e => { setPage(1); setF(s => ({ ...s, purpose: e.target.value })); }} aria-label="Purpose">
            <option value="">All purposes</option>
            {PURPOSE_KEYS.map(k => <option key={k} value={k}>{PURPOSES[k].label}</option>)}
          </select>
          <div className="flex gap-1">
            <input type="date" className={input} style={{ borderColor: C.line }} value={f.from} onChange={e => setF(s => ({ ...s, from: e.target.value }))} aria-label="From date" />
            <input type="date" className={input} style={{ borderColor: C.line }} value={f.to} onChange={e => setF(s => ({ ...s, to: e.target.value }))} aria-label="To date" />
          </div>
          <select className={input} style={{ borderColor: C.line }} value={f.sort} onChange={e => setF(s => ({ ...s, sort: e.target.value }))} aria-label="Sort">
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            <option value="issued">Recently issued</option><option value="reference">By reference</option>
          </select>
        </div>
      )}
      {d?.error && <p className="text-[13px]" style={{ color: TONE.red.fg }}>{d.error}</p>}
      <div className="overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: C.line }}>
        <table className="w-full min-w-[860px] text-[13px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider border-b" style={{ color: C.muted, borderColor: C.line }}>
              <th className="px-3 py-2.5">Reference</th><th className="px-3">Member</th><th className="px-3">Membership ID</th><th className="px-3">Purpose</th>
              <th className="px-3">Issue date</th><th className="px-3">Approved by</th><th className="px-3">Status</th><th className="px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {!d && <tr><td colSpan={8} className="px-3 py-4 text-gray-500">Loading…</td></tr>}
            {d && !rows.length && <tr><td colSpan={8} className="px-3 py-4" style={{ color: C.muted }}>Nothing here.</td></tr>}
            {rows.map(l => (
              <tr key={l.id} className="border-b last:border-0 hover:bg-[#FAFBFA]" style={{ borderColor: '#F1F4F2' }}>
                <td className="px-3 py-2.5 font-mono text-[12px]" style={{ color: l.reference_no ? C.ink : C.muted }}>{l.reference_no || '—'}</td>
                <td className="px-3 font-bold" style={{ color: C.ink }}>{l.member_name}</td>
                <td className="px-3 font-mono text-[12px]">{l.membership_id}</td>
                <td className="px-3">{PURPOSES[l.purpose]?.label}</td>
                <td className="px-3 whitespace-nowrap">{fmtDate(l.issue_date)}</td>
                <td className="px-3">{l.approved_by_name || '—'}</td>
                <td className="px-3"><Pill status={l.status} />{l.last_issue_error && l.status === 'approved' && <span className="ml-1 text-[11px]" style={{ color: TONE.red.fg }}>issue failed</span>}</td>
                <td className="px-3 text-right whitespace-nowrap">
                  <button type="button" className="font-bold underline mr-2" style={{ color: C.green }} onClick={() => onOpen(l.id)}>
                    {['issued', 'revoked'].includes(l.status) ? 'Review' : 'Open'}
                  </button>
                  {['issued', 'revoked'].includes(l.status) && <>
                    <button type="button" className="font-bold underline mr-2" style={{ color: C.green }} onClick={() => download(l, 'pdf')}>PDF</button>
                    <button type="button" className="font-bold underline" style={{ color: C.green }} onClick={() => download(l, 'jpg')}>JPG</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!compact && d && pages > 1 && (
        <div className="mt-3 flex items-center gap-2 text-[13px]">
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Previous</button>
          <span style={{ color: C.muted }}>Page {page} of {pages} · {d.total} letters</span>
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}

/* ── The letter editor / reviewer ───────────────────────────────────────── */
function Editor({ id, toast, onClose, onOpen }) {
  const [d, setD] = useState(null);
  const [form, setForm] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [sigs, setSigs] = useState([]);
  const [certSig, setCertSig] = useState('/signature.png');
  const [contact, setContact] = useState(() => contactFrom({}));
  const [isSuper, setIsSuper] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [problems, setProblems] = useState(null);
  const [preview, setPreview] = useState({ svg: '', pages: 1 });

  const adopt = (r) => {
    setD(r);
    const l = r.letter;
    setForm({
      purpose: l.purpose, recipient_org: l.recipient_org || '', opportunity: l.opportunity || '',
      father_name: l.father_name || '', father_relation: l.father_relation || '', father_verification: l.father_verification || '',
      contribution_details: l.contribution_details || '', contribution_evidence: l.contribution_evidence || '',
      request_basis: l.request_basis, request_note: l.request_note || '', internal_notes: l.internal_notes || '',
      issue_date: l.issue_date, signatory_id: l.signatory_id || '', show_name_on_verify: l.show_name_on_verify !== false,
      body_edited: !!l.body_edited, subject: l.subject, body: l.body,
    });
    setDirty(false);
  };
  const load = useCallback(async () => {
    const [r, t, s] = await Promise.all([aGet(`/api/admin/endorsements/${id}`), aGet('/api/admin/endorsements/templates'), aGet('/api/admin/endorsements/signatories')]);
    if (!r?.ok) { toast?.(r?.message || 'Could not open the letter.', 'err'); onClose(); return; }
    adopt(r); setTemplates(t?.templates || []); setSigs(s?.signatories || []);
    setCertSig(s?.certificateSignature || '/signature.png'); setIsSuper(!!s?.isSuper);
    setContact(s && 'contact' in s ? s.contact : contactFrom({}));
  }, [id, toast, onClose]);
  useEffect(() => { load(); }, [load]);

  const l = d?.letter;
  const issuedLike = l && ['issued', 'revoked'].includes(l.status);
  const editable = !!d?.me?.canEdit;
  const signatory = useMemo(() => sigs.find(s => s.id === form?.signatory_id) || d?.signatory, [sigs, form, d]);

  // Text: the template composed with the form, unless the editor took it over.
  const tpl = useMemo(() => {
    if (!form) return null;
    const active = templates.find(t => t.purpose === form.purpose && t.active);
    const used = l && form.purpose === l.purpose ? templates.find(t => t.id === l.template_id) : null;
    return used || active || { ...DEFAULT_TEMPLATES[form.purpose] };
  }, [templates, form, l]);
  const text = useMemo(() => {
    if (!form || !d) return { subject: '', body: '' };
    if (!editable || form.body_edited) return { subject: form.subject, body: form.body };
    return composeLetter(tpl, d.member || {}, form);
  }, [form, d, tpl, editable]);
  const check = useMemo(() => (form && d ? validateLetter({ ...form, ...text }, d.member) : null), [form, text, d]);

  // Live preview.
  useEffect(() => {
    if (!d || !form) return undefined;
    let off = false;
    (async () => {
      if (issuedLike) {
        const r = await aGet(`/api/admin/endorsements/${id}/file?format=layout`);
        if (!off && r?.ok && r.layout) setPreview({ svg: await layoutToSvg(r.layout, r.images), pages: r.layout.pages.length });
        return;
      }
      const model = letterModel({
        letter: { ...l, ...form, ...text }, member: d.member || {},
        signatory: signatory ? { ...signatory, signature: false } : null, issued: false, title: tpl?.title, qrSample: SAMPLE_QR,
        contact,
      });
      const out = await modelToSvg(model, { logo: LOGO }, { logo: { w: 512, h: 512 } });
      if (!off) setPreview(out);
    })();
    return () => { off = true; };
  }, [d, form, text, signatory, tpl, issuedLike, id, l, contact]);

  if (!d || !form) return <p className="text-[14px] text-gray-500">Loading…</p>;
  const set = (k) => (e) => { const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e; setForm(s => ({ ...s, [k]: v })); setDirty(true); };
  const m = d.member;

  const save = async () => {
    setBusy('save');
    const body = { ...form };
    if (!form.body_edited) { delete body.subject; delete body.body; }
    const r = await aPatch(`/api/admin/endorsements/${id}`, body);
    setBusy('');
    if (!r?.ok) { toast?.(r?.message || 'Could not save.', 'err'); return false; }
    adopt(r); toast?.('Saved.'); return true;
  };
  const act = async (action) => {
    let note = '';
    if (action === 'reject') { note = window.prompt('Why is it being rejected? (shown to the author)') || ''; if (!note.trim()) return; }
    if (action === 'revoke') { note = window.prompt(`Reason for revoking ${l.reference_no}? (shown on the verification page)`) || ''; if (note.trim().length < 5) return; }
    if (action === 'reissue') { note = window.prompt('What is being corrected? (kept with the record)') || ''; }
    if (action === 'approve' && !window.confirm(`Approve and issue this letter?\n\n${signatory?.display_name}'s signature will be applied, a reference and QR code generated, the PDF and JPG created and the member notified. This cannot be undone — an issued letter can only be revoked.`)) return;
    if (dirty && action === 'submit' && !(await save())) return;
    setBusy(action); setProblems(null);
    const r = await aPost(`/api/admin/endorsements/${id}`, { action, note });
    setBusy('');
    if (!r?.ok) { setProblems(r?.errors ? { message: r.message, errors: r.errors } : { message: r?.message, errors: [] }); toast?.(r?.message || 'That did not work.', 'err'); return; }
    toast?.(r.message || 'Done.');
    if (action === 'reissue' && r.id) { onOpen(r.id); return; }
    adopt(r);
  };
  const remove = async () => {
    if (!window.confirm('Delete this draft permanently?')) return;
    const r = await aDel(`/api/admin/endorsements/${id}`);
    if (!r?.ok) { toast?.(r?.message || 'Could not delete.', 'err'); return; }
    toast?.('Draft deleted.'); onClose();
  };
  const download = async (format) => {
    const r = await aGet(`/api/admin/endorsements/${id}/file?format=${format}`);
    if (r?.ok && r.url) { window.location.href = r.url; return; }
    if (format === 'jpg') {
      const lay = await aGet(`/api/admin/endorsements/${id}/file?format=layout`);
      if (lay?.ok && lay.layout) { saveBlob(await layoutToJpg(lay.layout, lay.images), fileName(l, m || l.member_snapshot, 'jpg')); return; }
    }
    toast?.(r?.message || 'Download unavailable.', 'err');
  };
  const P = PURPOSES[form.purpose];
  const relation = relationFor(m?.gender, form.father_relation);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onClose} className={btn} style={{ background: '#F1F4F2', color: C.deep }}>← All letters</button>
        <h2 className="text-[18px] font-black" style={{ color: C.deep }}>{l.reference_no || `${PURPOSES[l.purpose]?.label} — draft`}</h2>
        <Pill status={l.status} />
        {l.reissue_of && <span className="text-[12px]" style={{ color: C.muted }}>Correction of an earlier letter</span>}
      </div>

      {l.review_note && <p className="rounded-xl px-4 py-3 text-[13px]" style={{ background: TONE.amber.bg, color: TONE.amber.fg }}>Review note from {l.reviewed_by_name}: {l.review_note}</p>}
      {l.status === 'approved' && l.last_issue_error && <p className="rounded-xl px-4 py-3 text-[13px]" style={{ background: TONE.red.bg, color: TONE.red.fg }}>Issuance failed: {l.last_issue_error}</p>}
      {l.status === 'revoked' && <p className="rounded-xl px-4 py-3 text-[13px] font-bold" style={{ background: TONE.red.bg, color: TONE.red.fg }}>Revoked {when(l.revoked_at)} by {l.revoked_by_name}: {l.revocation_reason}</p>}
      {l.status === 'pending_approval' && d.me.approveBlockedReason && <p className="rounded-xl px-4 py-3 text-[13px]" style={{ background: '#F6F8F7', color: C.muted }}>{d.me.approveBlockedReason}</p>}

      <div className="grid xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)] gap-5 items-start">
        <div className="space-y-4">
          <section className="rounded-2xl border bg-white p-4" style={{ borderColor: C.line }}>
            <h3 className="text-[14px] font-black" style={{ color: C.deep }}>Member (from the member record)</h3>
            {m ? (
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                <dt style={{ color: C.muted }}>Name</dt><dd className="font-bold">{m.full_name}</dd>
                <dt style={{ color: C.muted }}>Membership ID</dt><dd className="font-mono">{m.membership_id}</dd>
                <dt style={{ color: C.muted }}>Village / UC</dt><dd>{[m.village, m.union_council].filter(Boolean).join(', ') || <i style={{ color: C.muted }}>not recorded — the letter omits it</i>}</dd>
                <dt style={{ color: C.muted }}>Category</dt><dd>{m.category}</dd>
                <dt style={{ color: C.muted }}>Status</dt><dd><span className="font-bold" style={{ color: m.eligible ? C.green : TONE.red.fg }}>{m.status}{m.eligible ? ' — in good standing' : ' — not eligible'}</span></dd>
                <dt style={{ color: C.muted }}>Member since</dt><dd>{fmtDate(m.member_since)}</dd>
                <dt style={{ color: C.muted }}>Gender</dt><dd>{m.gender || <i style={{ color: C.muted }}>not recorded</i>}</dd>
              </dl>
            ) : <p className="mt-2 text-[13px]" style={{ color: TONE.red.fg }}>This member record no longer exists{l.member_snapshot ? ` (issued to ${l.member_snapshot.full_name}, ${l.member_snapshot.membership_id})` : ''}.</p>}
          </section>

          {!issuedLike && (
            <section className="rounded-2xl border bg-white p-4 space-y-2" style={{ borderColor: C.line }}>
              <h3 className="text-[14px] font-black" style={{ color: C.deep }}>Signature to be applied</h3>
              <p className="text-[12px]" style={{ color: C.muted }}>
                {signatory ? `${signatory.display_name}, ${signatory.title}. Applied only when a super admin approves; the draft preview shows a placeholder.` : 'Choose the authorised signatory below.'}
              </p>
              {signatory && (isSuper
                ? <SignatureUpload signatory={signatory} fallback={certSig} toast={toast}
                    onSaved={(sNew) => setSigs(list => list.map(x => (x.id === sNew.id ? sNew : x)))} />
                : <SignatureUpload signatory={signatory} fallback={certSig} compact readOnly toast={toast} />)}
              {!isSuper && <p className="text-[11.5px]" style={{ color: C.muted }}>Only a super admin can upload or replace a signature.</p>}
            </section>
          )}

          <fieldset disabled={!editable} className="rounded-2xl border bg-white p-4 space-y-3" style={{ borderColor: C.line }}>
            <h3 className="text-[14px] font-black" style={{ color: C.deep }}>Letter</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <L label="Purpose">
                <select className={input} style={{ borderColor: C.line }} value={form.purpose} onChange={set('purpose')}>
                  {PURPOSE_KEYS.map(k => <option key={k} value={k}>{PURPOSES[k].label}</option>)}
                </select>
              </L>
              <L label="Issue date"><input type="date" className={input} style={{ borderColor: C.line }} value={form.issue_date} onChange={set('issue_date')} /></L>
              {form.purpose !== 'membership_verification' && (
                <L label={`Recommended for${P?.opportunityRequired ? ' (required)' : ''}`} hint={`e.g. ${P?.opportunityHint}`} wide>
                  <input className={input} style={{ borderColor: C.line }} value={form.opportunity} onChange={set('opportunity')} maxLength={300} />
                </L>
              )}
              <L label="Recipient organisation (optional)" hint="Printed as “To: …” instead of “To Whom It May Concern”." wide>
                <input className={input} style={{ borderColor: C.line }} value={form.recipient_org} onChange={set('recipient_org')} maxLength={200} />
              </L>
              <L label="Authorised signatory" wide>
                <select className={input} style={{ borderColor: C.line }} value={form.signatory_id} onChange={set('signatory_id')}>
                  <option value="">— choose —</option>
                  {sigs.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.display_name}, {s.title}{s.signature_url ? '' : ' (certificate signature)'}</option>)}
                </select>
              </L>
            </div>

            <div className="rounded-xl p-3 space-y-2" style={{ background: '#F8FAF8' }}>
              <div className="text-[12.5px] font-black" style={{ color: C.deep }}>Father’s name <span className="font-normal" style={{ color: C.muted }}>— not on the member record; printed only if verified</span></div>
              <div className="grid sm:grid-cols-[1fr_auto] gap-2">
                <input className={input} style={{ borderColor: C.line }} placeholder="Father’s name" value={form.father_name} onChange={set('father_name')} maxLength={120} />
                <select className={input} style={{ borderColor: C.line }} value={form.father_relation} onChange={set('father_relation')} aria-label="Relation">
                  <option value="">{relation ? `${relation} of (from gender)` : 'son/daughter?'}</option>
                  <option value="son">son of</option><option value="daughter">daughter of</option>
                </select>
              </div>
              <input className={input} style={{ borderColor: C.line }} placeholder="How it was verified (e.g. CNIC seen by General Secretary, 12 Nov)" value={form.father_verification} onChange={set('father_verification')} maxLength={300} />
            </div>

            {form.purpose !== 'membership_verification' && (
              <div className="rounded-xl p-3 space-y-2" style={{ background: '#F8FAF8' }}>
                <div className="text-[12.5px] font-black" style={{ color: C.deep }}>Contribution <span className="font-normal" style={{ color: C.muted }}>— optional; printed only with recorded evidence</span></div>
                <textarea className={input} style={{ borderColor: C.line }} rows={2} placeholder="e.g. coordinating the 2026 Roundu scholarship drive" value={form.contribution_details} onChange={set('contribution_details')} maxLength={600} />
                <input className={input} style={{ borderColor: C.line }} placeholder="Evidence reviewed (e.g. CEC minutes 3 Oct 2026; Progress Analytics record)" value={form.contribution_evidence} onChange={set('contribution_evidence')} maxLength={600} />
              </div>
            )}

            <div className="rounded-xl p-3 space-y-2" style={{ background: '#F8FAF8' }}>
              <div className="text-[12.5px] font-black" style={{ color: C.deep }}>Issued…</div>
              {Object.entries(BASIS).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-[13px]"><input type="radio" name="basis" checked={form.request_basis === k} onChange={() => set('request_basis')(k)} />{label}</label>
              ))}
              {form.request_basis === 'member_request' && <input className={input} style={{ borderColor: C.line }} placeholder="When and how the request was received (required)" value={form.request_note} onChange={set('request_note')} maxLength={400} />}
            </div>

            <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" checked={form.show_name_on_verify} onChange={set('show_name_on_verify')} className="mt-0.5" />Show the member’s name on the public verification page (recommended — it lets a recipient match the letter).</label>
            <L label="Internal notes (never printed)"><textarea className={input} style={{ borderColor: C.line }} rows={2} value={form.internal_notes} onChange={set('internal_notes')} maxLength={3000} /></L>
          </fieldset>

          <section className="rounded-2xl border bg-white p-4 space-y-2" style={{ borderColor: C.line }}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-black" style={{ color: C.deep }}>Letter text</h3>
              {editable && (form.body_edited
                ? <button type="button" className="text-[12px] font-bold underline" style={{ color: C.green }} onClick={() => { setForm(s => ({ ...s, body_edited: false })); setDirty(true); }}>Discard edits · regenerate from template</button>
                : <button type="button" className="text-[12px] font-bold underline" style={{ color: C.green }} onClick={() => { setForm(s => ({ ...s, body_edited: true, subject: text.subject, body: text.body })); setDirty(true); }}>Edit text by hand</button>)}
            </div>
            {form.body_edited && editable ? (
              <>
                <input className={input} style={{ borderColor: C.line }} value={form.subject} onChange={set('subject')} maxLength={300} aria-label="Subject" />
                <textarea className={`${input} font-mono text-[12.5px]`} style={{ borderColor: C.line }} rows={12} value={form.body} onChange={set('body')} maxLength={6000} aria-label="Body" />
                <p className="text-[11.5px]" style={{ color: C.muted }}>Blank line = new paragraph · **bold** · ==name in green==. Template v{l.template_version || '—'} is kept as it was.</p>
              </>
            ) : (
              <p className="text-[12px]" style={{ color: C.muted }}>Composed from the approved template{tpl?.version ? ` (v${tpl.version})` : ''} and the details above — clauses without verified information are left out.</p>
            )}
          </section>

          {check && editable && (
            <section className="rounded-2xl border bg-white p-4" style={{ borderColor: C.line }}>
              <h3 className="text-[14px] font-black" style={{ color: C.deep }}>Checks</h3>
              {check.ok ? <p className="mt-1 text-[13px]" style={{ color: C.green }}>✓ Ready to submit.</p>
                : check.errors.map(e => <p key={e} className="mt-1 text-[13px]" style={{ color: TONE.red.fg }}>✕ {e}</p>)}
            </section>
          )}
          {problems && <div className="rounded-xl px-3 py-2 text-[12.5px]" style={{ background: TONE.red.bg, color: TONE.red.fg }}>{problems.message} {problems.errors?.join(' ')}</div>}
        </div>

        <div className="space-y-3 xl:sticky xl:top-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-black" style={{ color: C.deep }}>{issuedLike ? 'Issued document' : 'Live preview — A4 landscape'}</h3>
            <span className="text-[12px]" style={{ color: C.muted }}>{preview.pages > 1 ? `${preview.pages} pages` : '1 page'}{!issuedLike ? ' · the real QR code, reference and signature are added when a super admin approves' : ''}</span>
          </div>
          <div className="rounded-2xl border bg-[#E9ECEA] p-2 sm:p-3 overflow-hidden" style={{ borderColor: C.line }}>
            {preview.svg
              ? <div className="w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:shadow-lg [&>svg]:bg-white" dangerouslySetInnerHTML={{ __html: preview.svg }} aria-label="Letter preview" role="img" />
              : <div className="aspect-[297/210] grid place-items-center text-[13px] text-gray-500">Preparing preview…</div>}
          </div>
          {issuedLike && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} style={{ background: C.deep, color: '#fff' }} onClick={() => download('pdf')}>Download PDF</button>
              <button type="button" className={btn} style={{ background: C.deep, color: '#fff' }} onClick={() => download('jpg')}>Download JPG</button>
              {d.files.map(f => <span key={f.format} className="text-[11.5px] self-center font-mono" style={{ color: C.muted }}>{f.format.toUpperCase()} {(f.bytes / 1024).toFixed(0)} KB · sha256 {f.content_hash.slice(0, 12)}…</span>)}
            </div>
          )}
        </div>
      </div>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-2xl border bg-white/95 p-3 shadow-lg backdrop-blur" style={{ borderColor: C.line }}>
        {editable && <button type="button" className={btn} style={{ background: C.deep, color: '#fff' }} disabled={!!busy} onClick={save}>{busy === 'save' ? 'Saving…' : dirty ? 'Save draft' : 'Saved'}</button>}
        {d.me.canSubmit && <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={!!busy || !check?.ok} title={check?.ok ? '' : 'Fix the problems under Checks'} onClick={() => act('submit')}>Submit for approval</button>}
        {d.me.canWithdraw && <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={!!busy} onClick={() => act('withdraw')}>Withdraw to draft</button>}
        {l.status === 'pending_approval' && d.me.canApprove && <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={!!busy} onClick={() => act('approve')}>{busy === 'approve' ? 'Issuing…' : 'Approve, sign & issue'}</button>}
        {l.status === 'pending_approval' && !d.me.canApprove && <span className="text-[12.5px]" style={{ color: C.muted }}>Awaiting a super admin’s approval.</span>}
        {d.me.canReject && <button type="button" className={btn} style={{ background: TONE.red.bg, color: TONE.red.fg }} disabled={!!busy} onClick={() => act('reject')}>Reject…</button>}
        {d.me.canIssue && <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} disabled={!!busy} onClick={() => act('issue')}>{busy === 'issue' ? 'Issuing…' : 'Retry issuance'}</button>}
        {d.me.canReissue && <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={!!busy} onClick={() => act('reissue')}>Reissue with corrections…</button>}
        {d.me.canRevoke && <button type="button" className={btn} style={{ background: TONE.red.bg, color: TONE.red.fg }} disabled={!!busy} onClick={() => act('revoke')}>Revoke…</button>}
        {d.me.canDelete && <button type="button" className={`${btn} ml-auto`} style={{ color: TONE.red.fg }} disabled={!!busy} onClick={remove}>Delete draft</button>}
      </div>

      <section className="rounded-2xl border bg-white p-4" style={{ borderColor: C.line }}>
        <h3 className="text-[14px] font-black" style={{ color: C.deep }}>History</h3>
        <ul className="mt-2 space-y-1 text-[12.5px]" style={{ color: C.ink }}>
          {d.log.map((a, i) => (
            <li key={i}><span style={{ color: C.muted }}>{when(a.created_at)}</span> · <b>{a.action.replace(/_/g, ' ')}</b>{a.to_status ? ` → ${STATUSES[a.to_status]?.label || a.to_status}` : ''} by {a.admin_name || '—'}{a.meta?.note ? ` — ${a.meta.note}` : ''}{a.meta?.reason ? ` — ${a.meta.reason}` : ''}{a.meta?.reference ? ` — ${a.meta.reference}` : ''}{a.meta?.format ? ` (${a.meta.format})` : ''}</li>
          ))}
        </ul>
        {l.internal_notes && !editable && <p className="mt-2 text-[12.5px]" style={{ color: C.muted }}>Internal notes: {l.internal_notes}</p>}
      </section>
    </div>
  );
}

/* ── Templates & signatories ────────────────────────────────────────────── */
function Templates({ toast }) {
  const [tpls, setTpls] = useState(null);
  const [sg, setSg] = useState(null);
  const [edit, setEdit] = useState(null);
  const [sEdit, setSEdit] = useState(null);
  const load = useCallback(async () => {
    const [t, s] = await Promise.all([aGet('/api/admin/endorsements/templates'), aGet('/api/admin/endorsements/signatories')]);
    setTpls(t?.ok ? t.templates : []); setSg(s?.ok ? s : { signatories: [], admins: [], isSuper: false });
  }, []);
  useEffect(() => { load(); }, [load]);
  const isSuper = !!sg?.isSuper;

  const saveTpl = async () => {
    const r = await aPost('/api/admin/endorsements/templates', edit);
    if (!r?.ok) { toast?.(r?.message || 'Could not save.', 'err'); return; }
    toast?.(r.message); setEdit(null); load();
  };
  const saveSig = async () => {
    const r = await aPost('/api/admin/endorsements/signatories', sEdit);
    if (!r?.ok) { toast?.(r?.message || 'Could not save.', 'err'); return; }
    toast?.('Signatory saved.'); setSEdit(null); load();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>Signatories & signatures</h3>
        <p className="text-[12.5px]" style={{ color: C.muted }}>
          The name, title and signature printed on a letter. Letters are approved and issued by a super admin only; the chosen
          signatory’s uploaded signature is applied at that moment. {isSuper ? '' : 'Only a super admin can change this.'}
        </p>
        <ul className="mt-3 space-y-3">
          {sg?.signatories.map(s => (
            <li key={s.id} className="rounded-xl border p-3" style={{ borderColor: C.line }}>
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <b style={{ color: C.ink }}>{s.display_name}</b><span style={{ color: C.muted }}>{s.title} · {s.org_line}</span>
                {!s.active && <span className="rounded-md px-1.5 py-0.5 text-[11px] font-bold" style={{ background: '#F1F4F2' }}>inactive</span>}
                {isSuper && <button type="button" className="ml-auto font-bold underline" style={{ color: C.green }} onClick={() => setSEdit({ ...s })}>Edit name / title</button>}
              </div>
              <div className="mt-2">
                {isSuper
                  ? <SignatureUpload signatory={s} fallback={sg.certificateSignature} toast={toast} onSaved={load} />
                  : <SignatureUpload signatory={s} fallback={sg.certificateSignature} compact readOnly toast={toast} />}
              </div>
            </li>
          ))}
        </ul>
        {isSuper && !sEdit && <button type="button" className={`${btn} mt-3`} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => setSEdit({ display_name: '', title: '', org_line: 'Tehreek-e-Nojawanan Roundu (TNR)', active: true })}>+ Add signatory</button>}
        {sEdit && (
          <div className="mt-3 grid sm:grid-cols-3 gap-3 rounded-xl p-3" style={{ background: '#F8FAF8' }}>
            <L label="Name as printed"><input className={input} style={{ borderColor: C.line }} value={sEdit.display_name} onChange={e => setSEdit(s => ({ ...s, display_name: e.target.value }))} /></L>
            <L label="Title"><input className={input} style={{ borderColor: C.line }} value={sEdit.title} onChange={e => setSEdit(s => ({ ...s, title: e.target.value }))} /></L>
            <L label="Organisation line"><input className={input} style={{ borderColor: C.line }} value={sEdit.org_line} onChange={e => setSEdit(s => ({ ...s, org_line: e.target.value }))} /></L>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={sEdit.active !== false} onChange={e => setSEdit(s => ({ ...s, active: e.target.checked }))} />Active</label>
            <p className="sm:col-span-3 text-[11.5px]" style={{ color: C.muted }}>Save, then upload the signature on the signatory’s card.</p>
            <div className="flex gap-2 sm:col-span-3">
              <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} onClick={saveSig}>Save signatory</button>
              <button type="button" className={btn} style={{ background: '#fff', color: C.deep }} onClick={() => setSEdit(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
        <h3 className="text-[15px] font-black" style={{ color: C.deep }}>Templates</h3>
        <p className="text-[12.5px]" style={{ color: C.muted }}>Each change is saved as a new version; letters keep the version they were written with. Use {'{{tokens}}'}, never [brackets].</p>
        <div className="mt-3 space-y-2">
          {PURPOSE_KEYS.map(p => {
            const vs = (tpls || []).filter(t => t.purpose === p);
            const act = vs.find(t => t.active);
            return (
              <details key={p} className="rounded-xl border p-3" style={{ borderColor: C.line }}>
                <summary className="cursor-pointer text-[13.5px] font-bold" style={{ color: C.ink }}>
                  {PURPOSES[p].label} <span className="font-normal" style={{ color: C.muted }}>· v{act?.version || '—'}{vs.length > 1 ? ` · ${vs.length} versions` : ''}</span>
                </summary>
                {act && <div className="mt-2 text-[12.5px] space-y-1">
                  <div><b>Title:</b> {act.title}</div><div><b>Subject:</b> {act.subject}</div>
                  <pre className="whitespace-pre-wrap rounded-lg p-2 text-[12px]" style={{ background: '#F8FAF8' }}>{act.body}</pre>
                </div>}
                {isSuper && <button type="button" className="mt-2 font-bold underline text-[12.5px]" style={{ color: C.green }} onClick={() => setEdit({ purpose: p, title: act?.title || '', subject: act?.subject || '', body: act?.body || '', notes: '' })}>Edit (new version)</button>}
              </details>
            );
          })}
        </div>
        {edit && (
          <div className="mt-4 space-y-2 rounded-xl p-3" style={{ background: '#F8FAF8' }}>
            <div className="text-[13px] font-black" style={{ color: C.deep }}>New version — {PURPOSES[edit.purpose].label}</div>
            <input className={input} style={{ borderColor: C.line }} value={edit.title} onChange={e => setEdit(s => ({ ...s, title: e.target.value }))} aria-label="Title" />
            <input className={input} style={{ borderColor: C.line }} value={edit.subject} onChange={e => setEdit(s => ({ ...s, subject: e.target.value }))} aria-label="Subject" />
            <textarea className={`${input} font-mono text-[12px]`} style={{ borderColor: C.line }} rows={12} value={edit.body} onChange={e => setEdit(s => ({ ...s, body: e.target.value }))} aria-label="Body" />
            <input className={input} style={{ borderColor: C.line }} placeholder="What changed and who approved the wording" value={edit.notes} onChange={e => setEdit(s => ({ ...s, notes: e.target.value }))} />
            <div className="text-[11.5px]" style={{ color: C.muted }}>Tokens: {TOKENS.map(([t, d]) => <span key={t} className="mr-2"><code>{t}</code> {d};</span>)}</div>
            <div className="flex gap-2"><button type="button" className={btn} style={{ background: C.green, color: '#fff' }} onClick={saveTpl}>Save as new version</button>
              <button type="button" className={btn} style={{ background: '#fff', color: C.deep }} onClick={() => setEdit(null)}>Cancel</button></div>
          </div>
        )}
      </section>
    </div>
  );
}

/* ── Audit ──────────────────────────────────────────────────────────────── */
function Audit() {
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  useEffect(() => { aGet(`/api/admin/endorsements/audit?page=${page}`).then(r => setD(r?.ok ? r : { events: [], total: 0 })); }, [page]);
  return (
    <div className="space-y-3">
      {d?.verifications30d && (
        <p className="text-[13px]" style={{ color: C.muted }}>
          Public verifications in the last 30 days: <b style={{ color: C.ink }}>{d.verifications30d.total}</b>, of which <b style={{ color: C.ink }}>{d.verifications30d.notFound}</b> matched no letter.
        </p>
      )}
      <div className="overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: C.line }}>
        <table className="w-full min-w-[760px] text-[12.5px]">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider border-b" style={{ color: C.muted, borderColor: C.line }}>
            <th className="px-3 py-2">When</th><th className="px-3">Action</th><th className="px-3">Letter</th><th className="px-3">Change</th><th className="px-3">By</th><th className="px-3">Details</th></tr></thead>
          <tbody>
            {!d && <tr><td colSpan={6} className="px-3 py-3 text-gray-500">Loading…</td></tr>}
            {d?.events.map(a => (
              <tr key={a.id} className="border-b last:border-0" style={{ borderColor: '#F1F4F2' }}>
                <td className="px-3 py-2 whitespace-nowrap">{when(a.created_at)}</td>
                <td className="px-3 font-bold">{a.action.replace(/_/g, ' ')}</td>
                <td className="px-3 font-mono">{a.reference || (a.letter_id ? 'draft' : '—')}</td>
                <td className="px-3">{a.from_status || a.to_status ? `${a.from_status || '—'} → ${a.to_status || '—'}` : ''}</td>
                <td className="px-3">{a.admin_name || '—'}</td>
                <td className="px-3" style={{ color: C.muted }}>{[a.meta?.note, a.meta?.reason, a.meta?.reference, a.meta?.format, a.meta?.error].filter(Boolean).join(' · ').slice(0, 140)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {d && d.total > 50 && (
        <div className="flex gap-2 items-center text-[13px]">
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Newer</button>
          <span style={{ color: C.muted }}>Page {page}</span>
          <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} disabled={page * 50 >= d.total} onClick={() => setPage(p => p + 1)}>Older →</button>
        </div>
      )}
    </div>
  );
}
