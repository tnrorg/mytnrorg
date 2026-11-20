'use client';
import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Users, MapPin, UserCheck, Hourglass, ClipboardList, AlertTriangle, FileText, UserX, Download, ShieldCheck } from 'lucide-react';
import { aGet, aPost, aPatch } from './adminApi';
import {
  C, fmtDate, input, btnPrimary, btnSoft, btnDanger, Kpi, Panel, Pill, Empty, Notice, TabBar, Modal, Field, Trend, Progress,
  TaskCard, TaskActionDialog, TaskHistory, TaskForm, Skeleton, Avatar, downloadCsv, useAsk,
} from '@/components/office/OfficeUI';
import {
  DESIGNATIONS, designationLabel, SEAT, NOMINATION_KINDS, NOMINATION_STATUS, ISSUE_STATUS, REPORT_STATUS, periodLabel,
  UC_REPORT_SECTIONS, VILLAGE_REPORT_SECTIONS, activityLabel, toCsv, VFP_TITLE,
} from '@/lib/ucOffice';

/* Admin → UC Management — the command centre for Union Councils.
 *
 * Pick a Union Council and every section reloads for it (the previous
 * council's data is cleared first, so nothing stale is shown). VFP approvals
 * are a Super Admin decision; other admins see the queue read-only. All
 * numbers come from records via /api/admin/uc-office. */

const SEAT_TONE = { none: '#6B7280', pending: '#B45309', active: '#15803D', rejected: '#B91C1C', vacant: '#9A3412' };
const SECTIONS = [['overview', 'Overview'], ['team', 'Team Management'], ['villages', 'Villages & VFP'], ['approvals', 'VFP Approvals'],
  ['tasks', 'Tasks & Assignments'], ['analytics', 'Performance & Analytics'], ['reports', 'Reports'], ['issues', 'Community Issues']];

export default function UcOfficeTab({ toast }) {
  const [list, setList] = useState(null);
  const [uc, setUc] = useState('');
  const [find, setFind] = useState('');
  const [d, setD] = useState(null);
  const [sec, setSec] = useState('overview');
  const [queue, setQueue] = useState(null);
  const [note, setNote] = useState({ msg: '' });

  const say = (msg, tone = 'ok') => { setNote({ msg, tone }); toast?.(msg, tone === 'err' ? 'err' : 'ok'); };
  const loadList = useCallback(() => aGet('/api/admin/uc-office').then(r => setList(r?.ok ? r : { councils: [], error: r?.message })), []);
  const loadQueue = useCallback(() => aGet('/api/admin/uc-office/vfp').then(r => setQueue(r?.ok ? r : { queue: [] })), []);
  const loadUc = useCallback(async () => { if (!uc) return; setD(null); const r = await aGet(`/api/admin/uc-office?uc=${uc}`); setD(r?.ok ? r : { error: r?.message }); }, [uc]);
  useEffect(() => { loadList(); loadQueue(); }, [loadList, loadQueue]);
  useEffect(() => { loadUc(); }, [loadUc]);
  const act = async (fn) => { const r = await fn(); if (!r?.ok) { say(r?.message || r?.hint || 'Something went wrong.', 'err'); return false; } say(r.message || 'Saved.'); await Promise.all([loadUc(), loadList(), loadQueue()]); return true; };

  const councils = (list?.councils || []).filter(c => !find || c.name.toLowerCase().includes(find.toLowerCase()));
  const isSuper = !!(list?.isSuper || queue?.isSuper);

  return (
    <div className="space-y-5 text-[#15231D]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-black" style={{ color: C.deep }}>UC Management</h2>
          <p className="text-[13.5px]" style={{ color: C.muted }}>Union Council Coordinators, Village Focal Persons, tasks, issues and reports.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Find a Union Council">{(id) => <input id={id} className={`${input} w-48`} value={find} onChange={e => setFind(e.target.value)} placeholder="Type to filter" />}</Field>
          <Field label="Select Union Council">
            {(id) => (
              <select id={id} className={`${input} w-64 font-bold`} value={uc} onChange={e => { setD(null); setUc(e.target.value); setSec(e.target.value ? 'overview' : sec); }}>
                <option value="">All Union Councils</option>
                {councils.map(c => <option key={c.id} value={c.id}>{c.name}{c.pending_nominations ? ` (${c.pending_nominations} pending)` : ''}</option>)}
              </select>
            )}
          </Field>
        </div>
      </div>
      {(list?.needsMigration || list?.hint) && <Notice tone="err" msg={list.hint} />}
      <Notice msg={note.msg} tone={note.tone} onClose={() => setNote({ msg: '' })} />
      {!list && <Skeleton className="h-40" />}

      {list && !uc && (
        <>
          {queue?.queue?.length > 0 && (
            <Panel title={`VFP approval requests (${queue.queue.length})`}>
              <Approvals queue={queue.queue} isSuper={isSuper} act={act} />
            </Panel>
          )}
          <CrossUc list={list} onPick={(id) => setUc(id)} />
        </>
      )}

      {uc && (
        <>
          <TabBar tabs={SECTIONS.map(([k, l]) => [k, l, k === 'approvals' ? (queue?.queue || []).filter(q => q.union_council_id === uc).length : 0])} value={sec} onChange={setSec} label="UC Management sections" />
          {!d && <Skeleton className="h-48" />}
          {d?.error && <Empty>{d.error}</Empty>}
          {d && !d.error && (
            <motion.div key={`${uc}-${sec}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
              {sec === 'overview' && <Overview d={d} />}
              {sec === 'team' && <Team d={d} uc={uc} act={act} />}
              {sec === 'villages' && <Villages d={d} uc={uc} act={act} isSuper={isSuper} />}
              {sec === 'approvals' && <Panel title="VFP approval requests"><Approvals queue={(queue?.queue || []).filter(q => q.union_council_id === uc)} isSuper={isSuper} act={act} /></Panel>}
              {sec === 'tasks' && <Tasks d={d} uc={uc} act={act} />}
              {sec === 'analytics' && <Analytics d={d} />}
              {sec === 'reports' && <Reports d={d} act={act} />}
              {sec === 'issues' && <Issues d={d} act={act} />}
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}

function CrossUc({ list, onPick }) {
  const c = list.councils || [];
  const tot = (k) => c.reduce((s, x) => s + (x[k] || 0), 0);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Kpi icon={Users} label="Approved members" value={tot('approved_members')} hint={list.unlinked_members ? `${list.unlinked_members} not linked to a UC` : undefined} />
        <Kpi icon={MapPin} label="Villages" value={tot('villages')} />
        <Kpi icon={UserCheck} label="Active coordinators" value={tot('coordinators')} />
        <Kpi icon={ShieldCheck} label="Active VFPs" value={tot('vfps')} />
        <Kpi icon={Hourglass} label="Pending VFP nominations" value={list.pending_nominations} tone={C.gold} />
      </div>
      <Panel title="Compare Union Councils">
        <p className="mb-3 text-[12.5px]" style={{ color: C.muted }}>Completion = approved completed tasks ÷ assigned tasks (cancelled excluded). Click a council to open it.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead><tr className="text-left" style={{ color: C.muted }}>{['Union Council', 'Members', 'Villages', 'Coordinators', 'VFPs', 'VFP coverage', 'Tasks', 'Overdue', 'Completion'].map(h => <th key={h} className="px-2 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {c.map(x => (
                <tr key={x.id} className="cursor-pointer border-t border-[#EEF2EF] hover:bg-[#F5F8F6]" onClick={() => onPick(x.id)}>
                  <td className="px-2 py-2 font-bold" style={{ color: C.deep }}>{x.name}</td><td className="px-2 py-2">{x.approved_members}</td><td className="px-2 py-2">{x.villages}</td>
                  <td className="px-2 py-2">{x.coordinators || <span className="text-red-700">0</span>}</td><td className="px-2 py-2">{x.vfps}</td>
                  <td className="px-2 py-2 w-32">{x.villages ? <><div className="mb-1">{Math.round((x.vfps / x.villages) * 100)}%</div><Progress value={(x.vfps / x.villages) * 100} /></> : '—'}</td>
                  <td className="px-2 py-2">{x.tasks.assigned}</td><td className="px-2 py-2" style={{ color: x.tasks.overdue ? '#B91C1C' : undefined }}>{x.tasks.overdue}</td>
                  <td className="px-2 py-2">{x.tasks.completionRate == null ? '—' : `${x.tasks.completionRate}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!c.length && <Empty>No Union Councils are recorded. Add them in Membership → Areas.</Empty>}
      </Panel>
    </div>
  );
}

function Overview({ d }) {
  const k = d.overview.kpis; const t = d.overview.tasks;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kpi icon={Users} label="Approved members" value={k.approved_members} hint={`${k.new_registrations_30d} in the last 30 days`} />
        <Kpi icon={Hourglass} label="Pending applications" value={k.pending_applications} />
        <Kpi icon={MapPin} label="Villages" value={k.villages} />
        <Kpi icon={UserCheck} label="Active coordinators" value={k.active_coordinators} />
        <Kpi icon={ShieldCheck} label="Active VFPs" value={k.active_vfps} hint={`${k.vacant_vfps} vacant`} />
        <Kpi icon={Hourglass} label="Pending VFP approvals" value={k.pending_nominations} tone={C.gold} />
        <Kpi icon={ClipboardList} label="UC tasks" value={t.uc.assigned} hint={`${t.uc.pending_review} awaiting review`} />
        <Kpi icon={ClipboardList} label="Village tasks" value={t.village.assigned} hint={`${t.village.overdue} overdue`} />
        <Kpi icon={AlertTriangle} label="Open issues" value={k.open_issues} tone="#B45309" />
        <Kpi icon={FileText} label="Reports to review" value={k.reports_awaiting_review} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Membership trend"><Trend points={d.overview.membership_trend} /></Panel>
        <Panel title="Recent activity">
          {d.activities.length ? <ul className="space-y-2 text-[13px]">{d.activities.slice(0, 8).map(a => <li key={a.id} className="flex justify-between gap-2"><span><strong>{a.title}</strong> · {activityLabel(a.kind)}</span><span style={{ color: C.muted }}>{a.village || 'UC'} · {fmtDate(a.activity_date)}</span></li>)}</ul> : <Empty>No activities recorded yet.</Empty>}
        </Panel>
      </div>
      <Panel title={`Pending membership applications (${d.pending_applications.length})`}>
        {d.pending_applications.length ? <ul className="divide-y divide-[#EEF2EF] text-[13px]">{d.pending_applications.slice(0, 10).map(a => <li key={a.id} className="flex justify-between gap-2 py-2"><span><strong>{a.full_name}</strong> · {a.village || '—'}</span><span style={{ color: C.muted }}>{a.status.replace(/_/g, ' ')} · {fmtDate(a.created_at)}</span></li>)}</ul> : <Empty>None waiting.</Empty>}
      </Panel>
    </div>
  );
}

function Team({ d, uc, act }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(''); const [found, setFound] = useState([]); const [pick, setPick] = useState(null);
  const [f, setF] = useState({ designation: 'coordinator', appointed_on: new Date().toISOString().slice(0, 10), expires_on: '', notes: '' });
  const [askUi, ask] = useAsk();
  useEffect(() => { if (q.trim().length < 2) { setFound([]); return; } const t = setTimeout(() => aGet(`/api/admin/uc-office/team?q=${encodeURIComponent(q)}`).then(r => setFound(r?.members || [])), 250); return () => clearTimeout(t); }, [q]);
  const active = d.team.filter(t => t.status === 'active');
  const past = d.team.filter(t => t.status !== 'active');
  return (
    <div className="space-y-5">
      <Panel title={`Active team (${active.length})`} action={<button type="button" className={btnPrimary} onClick={() => setOpen(true)}>Appoint</button>}>
        {active.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {active.map(a => (
              <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-[#E4E9E6] p-3">
                <Avatar name={a.member?.full_name} src={a.member?.photo_url} />
                <div className="min-w-0 flex-1">
                  <div className="font-black" style={{ color: C.deep }}>{a.member?.full_name}</div>
                  <div className="text-[12px]" style={{ color: C.muted }}>{designationLabel(a.designation)} · {a.member?.membership_id} · since {fmtDate(a.appointed_on)}{a.expires_on ? ` · until ${fmtDate(a.expires_on)}` : ''}</div>
                  {a.expired && <Pill tone="#B91C1C">Expired — no access</Pill>}
                </div>
                <button type="button" className={btnDanger} onClick={async () => { const reason = await ask(`Revoke ${a.member?.full_name}`, { required: true, label: 'Reason' }); if (reason) act(() => aPatch('/api/admin/uc-office/team', { id: a.id, action: 'revoke', reason })); }}><UserX size={14} aria-hidden="true" />Revoke</button>
              </li>
            ))}
          </ul>
        ) : <Empty>No active coordinator. Appoint one so the UC Office opens for them.</Empty>}
      </Panel>
      <Panel title="Appointment history">
        {past.length ? <ul className="divide-y divide-[#EEF2EF] text-[13px]">{past.map(a => <li key={a.id} className="py-2"><strong>{a.member?.full_name}</strong> · {designationLabel(a.designation)} · {fmtDate(a.appointed_on)} → {fmtDate(a.ended_at)} · <Pill tone="#6B7280">{a.status}</Pill>{a.end_reason ? ` — ${a.end_reason}` : ''} <span style={{ color: C.muted }}>({a.ended_by})</span></li>)}</ul> : <Empty>No past appointments.</Empty>}
      </Panel>
      <Modal open={open} title={`Appoint to ${d.uc.name}`} onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <Field label="Search approved member">{(id) => <input id={id} className={input} value={q} onChange={e => setQ(e.target.value)} placeholder="Name or membership ID" />}</Field>
          <ul className="max-h-48 space-y-1 overflow-y-auto">{found.map(m => <li key={m.id}><button type="button" aria-pressed={pick?.id === m.id} onClick={() => setPick(m)} className={`w-full rounded-xl p-2 text-left text-[13px] ${pick?.id === m.id ? 'bg-[#0B6B4F] text-white' : 'hover:bg-[#F5F8F6]'}`}><strong>{m.full_name}</strong> · {m.membership_id} · {m.union_council || '—'} / {m.village || '—'}</button></li>)}</ul>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Designation">{(id) => <select id={id} className={input} value={f.designation} onChange={e => setF(s => ({ ...s, designation: e.target.value }))}>{DESIGNATIONS.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select>}</Field>
            <Field label="Appointment date">{(id) => <input id={id} type="date" className={input} value={f.appointed_on} onChange={e => setF(s => ({ ...s, appointed_on: e.target.value }))} />}</Field>
            <Field label="End date (optional)" hint="Access ends automatically on this date.">{(id) => <input id={id} type="date" className={input} value={f.expires_on} onChange={e => setF(s => ({ ...s, expires_on: e.target.value }))} />}</Field>
          </div>
          <Field label="Notes (optional)">{(id) => <textarea id={id} rows={2} className={input} value={f.notes} onChange={e => setF(s => ({ ...s, notes: e.target.value }))} />}</Field>
          {pick && pick.union_council_id && pick.union_council_id !== uc && <Notice tone="err" msg={`${pick.full_name} is registered in ${pick.union_council}, not ${d.uc.name}. Appoint only if that is intended.`} />}
          <div className="flex justify-end gap-2"><button type="button" className={btnSoft} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className={btnPrimary} disabled={!pick} onClick={async () => { if (await act(() => aPost('/api/admin/uc-office/team', { member_id: pick.id, union_council_id: uc, ...f }))) { setOpen(false); setPick(null); setQ(''); } }}>Appoint</button></div>
        </div>
      </Modal>
      {askUi}
    </div>
  );
}

function Villages({ d, uc, act, isSuper }) {
  const [nom, setNom] = useState(null);
  const [askUi, ask] = useAsk();
  return (
    <Panel title={`Villages (${d.overview.villages.length})`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead><tr className="text-left" style={{ color: C.muted }}>{['Village', 'Members', 'New 30d', VFP_TITLE, 'Status', 'Open request', ''].map(h => <th key={h} className="px-2 py-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {d.overview.villages.map(v => (
              <tr key={v.id} className="border-t border-[#EEF2EF]">
                <td className="px-2 py-2 font-bold" style={{ color: C.deep }}>{v.name}</td><td className="px-2 py-2">{v.approved_members}</td><td className="px-2 py-2">{v.recent_registrations}</td>
                <td className="px-2 py-2">{v.vfp ? `${v.vfp.full_name} (${v.vfp.membership_id})` : '—'}</td>
                <td className="px-2 py-2"><Pill tone={SEAT_TONE[v.seat]}>{SEAT[v.seat]}</Pill></td>
                <td className="px-2 py-2">{v.open_nomination ? `${NOMINATION_KINDS[v.open_nomination.kind]}: ${v.open_nomination.member?.full_name}` : '—'}</td>
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  {!v.open_nomination && <button type="button" className={btnSoft} onClick={() => setNom(v)}>{v.vfp ? 'Nominate replacement' : 'Nominate'}</button>}
                  {v.vfp && isSuper && <button type="button" className={`${btnDanger} ml-1`} onClick={async () => { const reason = await ask(`Revoke ${v.vfp.full_name} (${v.name})`, { required: true, label: 'Reason' }); if (reason) act(() => aPost('/api/admin/uc-office/vfp', { action: 'revoke', appointment_id: v.vfp.appointment_id, reason })); }}>Revoke</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!d.overview.villages.length && <Empty>No villages recorded for this council. Add them in Membership → Areas.</Empty>}
      <Modal open={!!nom} title={nom ? `Nominate the ${VFP_TITLE} — ${nom.name}` : ''} onClose={() => setNom(null)}>{nom && <AdminNominate v={nom} uc={uc} act={act} done={() => setNom(null)} />}</Modal>
      {askUi}
    </Panel>
  );
}

function AdminNominate({ v, uc, act, done }) {
  const [q, setQ] = useState(''); const [found, setFound] = useState([]); const [pick, setPick] = useState(null); const [reason, setReason] = useState('');
  useEffect(() => { if (q.trim().length < 2) { setFound([]); return; } const t = setTimeout(() => aGet(`/api/admin/uc-office/team?q=${encodeURIComponent(q)}`).then(r => setFound((r?.members || []))), 250); return () => clearTimeout(t); }, [q]);
  return (
    <div className="space-y-3">
      <Field label={`Search an approved member registered in ${v.name}`}>{(id) => <input id={id} className={input} value={q} onChange={e => setQ(e.target.value)} />}</Field>
      <ul className="max-h-48 space-y-1 overflow-y-auto">{found.map(m => <li key={m.id}><button type="button" aria-pressed={pick?.id === m.id} onClick={() => setPick(m)} className={`w-full rounded-xl p-2 text-left text-[13px] ${pick?.id === m.id ? 'bg-[#0B6B4F] text-white' : 'hover:bg-[#F5F8F6]'}`}><strong>{m.full_name}</strong> · {m.membership_id} · {m.village || '—'}</button></li>)}</ul>
      <Field label="Reason">{(id) => <textarea id={id} rows={3} className={input} value={reason} onChange={e => setReason(e.target.value)} />}</Field>
      <p className="text-[12px]" style={{ color: C.muted }}>The server checks the member is approved and registered in this village. A Super Admin still approves it.</p>
      <div className="flex justify-end gap-2"><button type="button" className={btnSoft} onClick={done}>Cancel</button>
        <button type="button" className={btnPrimary} disabled={!pick || reason.trim().length < 10} onClick={async () => { if (await act(() => aPost('/api/admin/uc-office/vfp', { action: 'nominate', union_council_id: uc, village_id: v.id, member_id: pick.id, reason }))) done(); }}>Submit nomination</button></div>
    </div>
  );
}

function Approvals({ queue, isSuper, act }) {
  const [askUi, ask] = useAsk();
  if (!queue.length) return <Empty>No nominations are waiting.</Empty>;
  const decide = async (n, decision) => {
    const note = decision === 'approve' ? '' : await ask(decision === 'reject' ? 'Reason for rejecting' : 'What should the coordinator clarify?', { required: true, label: decision === 'reject' ? 'Reason' : 'Question' });
    if (note === null) return;
    act(() => aPost('/api/admin/uc-office/vfp', { id: n.id, decision, note }));
  };
  return (
    <>
      {!isSuper && <Notice tone="err" msg="Only a Super Admin can approve or reject Village Focal Person appointments. You can review the requests." />}
      <ul className="space-y-3">
        {queue.map(n => (
          <li key={n.id} className="rounded-2xl border border-[#E4E9E6] p-4">
            <div className="flex flex-wrap items-center gap-2"><Pill tone="#7C3AED">{n.kind_label}</Pill><Pill tone="#B45309">{NOMINATION_STATUS[n.status]}</Pill><span className="text-[12px]" style={{ color: C.muted }}>{n.union_council} → {n.village} · {fmtDate(n.created_at)}</span></div>
            <div className="mt-2 flex items-center gap-3"><Avatar name={n.member?.full_name} src={n.member?.photo_url} /><div><div className="font-black" style={{ color: C.deep }}>{n.member?.full_name}</div><div className="text-[12.5px]" style={{ color: C.muted }}>{n.member?.membership_id} · nominated by {n.nominator}</div></div></div>
            <p className="mt-2 whitespace-pre-line text-[13.5px]"><strong>Reason:</strong> {n.reason}</p>
            {n.details && <p className="text-[13px] text-gray-600">{n.details}</p>}
            {n.review_note && <p className="mt-1 text-[12.5px]"><strong>Earlier question:</strong> {n.review_note}</p>}
            <p className="mt-1 text-[12.5px]" style={{ color: C.muted }}>Current VFP: {n.current_vfp ? `${n.current_vfp.full_name} (since ${fmtDate(n.current_vfp.appointed_at)})` : 'none'}{n.prior?.length ? ` · ${n.prior.length} earlier decision(s): ${n.prior.map(p => NOMINATION_STATUS[p.status]).join(', ')}` : ''}</p>
            {isSuper && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={btnPrimary} onClick={() => decide(n, 'approve')}>{n.kind === 'revocation' ? 'Approve revocation' : 'Approve'}</button>
                <button type="button" className={btnSoft} onClick={() => decide(n, 'clarify')}>Request clarification</button>
                <button type="button" className={btnDanger} onClick={() => decide(n, 'reject')}>Reject</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {askUi}
    </>
  );
}

function Tasks({ d, uc, act }) {
  const [creating, setCreating] = useState(false); const [dlg, setDlg] = useState(null); const [hist, setHist] = useState(null); const [lvl, setLvl] = useState('uc');
  const coords = d.team.filter(t => t.status === 'active' && !t.expired);
  const vName = Object.fromEntries(d.overview.villages.map(v => [v.id, v.name]));
  const tasks = d.tasks.filter(t => t.level === lvl).map(t => ({ ...t, village_name: vName[t.village_id] }));
  const actions = (t) => [
    t.status === 'pending_review' && { key: 'approve', label: 'Approve', tone: 'primary' },
    t.status === 'pending_review' && { key: 'return', label: 'Return for revision' },
    !['completed', 'cancelled'].includes(t.status) && { key: 'cancel', label: 'Cancel', tone: 'danger' },
    ['completed', 'cancelled'].includes(t.status) && { key: 'reopen', label: 'Reopen' },
  ].filter(Boolean);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">{[['uc', 'Coordinator tasks'], ['village', 'Village (VFP) tasks']].map(([k, l]) => <button key={k} type="button" className={lvl === k ? btnPrimary : btnSoft} onClick={() => setLvl(k)}>{l}</button>)}</div>
        <button type="button" className={btnPrimary} onClick={() => setCreating(true)} disabled={!coords.length}>Assign task to coordinator</button>
      </div>
      {!coords.length && <Notice tone="err" msg="Appoint a coordinator before assigning UC tasks." />}
      {tasks.length ? <ul className="space-y-3">{tasks.map(t => <TaskCard key={t.id} task={t} showVillage actions={actions(t)} onAction={(task, action) => setDlg({ task, action })}
        onHistory={async (task) => { setHist({ task, updates: null }); const r = await aGet(`/api/admin/uc-office/tasks?id=${task.id}`); setHist({ task, updates: r?.updates || [] }); }} />)}</ul> : <Empty>No tasks here yet.</Empty>}
      <Modal open={creating} wide title={`New UC task — ${d.uc.name}`} onClose={() => setCreating(false)}>
        <TaskForm targetLabel="Assign to" extraTarget={{ value: 'team', label: `Whole UC team (${coords.length})` }} targets={coords.map(c => ({ value: c.member_id, label: `${c.member?.full_name} — ${designationLabel(c.designation)}` }))}
          onCancel={() => setCreating(false)}
          onSubmit={async (f) => { if (await act(() => aPost('/api/admin/uc-office/tasks', { union_council_id: uc, assign_to: f.target === 'team' ? 'team' : 'individual', member_id: f.target, ...f }))) setCreating(false); }} />
      </Modal>
      <TaskActionDialog state={dlg} onClose={() => setDlg(null)} onSubmit={async ({ note }) => { if (await act(() => aPatch('/api/admin/uc-office/tasks', { id: dlg.task.id, action: dlg.action, note }))) setDlg(null); }} />
      <Modal open={!!hist} title={hist ? `History — ${hist.task.title}` : ''} onClose={() => setHist(null)}>{hist && <TaskHistory updates={hist.updates} />}</Modal>
    </div>
  );
}

function PerfTable({ rows, kind }) {
  if (!rows.length) return <Empty>{kind === 'vfp' ? 'No active Village Focal Persons.' : 'No active coordinators.'}</Empty>;
  const head = ['Name', kind === 'vfp' ? 'Village' : 'Designation', 'Assigned', 'Completed', 'Overdue', 'Completion', 'On time', 'Reports (accepted)', 'Activities'];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-[13px]">
        <thead><tr className="text-left" style={{ color: C.muted }}>{head.map(h => <th key={h} className="px-2 py-2 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{rows.map(p => (
          <tr key={p.member_id} className="border-t border-[#EEF2EF]">
            <td className="px-2 py-2 font-bold" style={{ color: C.deep }}>{p.name}</td><td className="px-2 py-2">{kind === 'vfp' ? p.village : designationLabel(p.designation)}</td>
            <td className="px-2 py-2">{p.tasks.assigned}</td><td className="px-2 py-2">{p.tasks.completed}</td><td className="px-2 py-2" style={{ color: p.tasks.overdue ? '#B91C1C' : undefined }}>{p.tasks.overdue}</td>
            <td className="px-2 py-2 w-28">{p.tasks.completionRate == null ? '—' : <><div className="mb-1">{p.tasks.completionRate}%</div><Progress value={p.tasks.completionRate} /></>}</td>
            <td className="px-2 py-2">{p.tasks.onTimeRate == null ? '—' : `${p.tasks.onTimeRate}%`}</td>
            <td className="px-2 py-2">{p.reports_submitted} ({p.reports_accepted})</td><td className="px-2 py-2">{p.activities}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Analytics({ d }) {
  const t = d.overview.tasks;
  return (
    <div className="space-y-5">
      <Panel title="How the figures are worked out">
        <ul className="list-inside list-disc space-y-1 text-[12.5px]" style={{ color: C.muted }}>
          <li>Task completion rate = tasks approved as completed ÷ tasks assigned, excluding cancelled tasks.</li>
          <li>Submitted work awaiting review is not counted as completed. Overdue = past the due date and not finished.</li>
          <li>A task given to the whole UC team counts once for the council, and once for each team member individually.</li>
          <li>Membership counts are approved and active members linked to this council. Data as of {fmtDate(d.generated_at)} {new Date(d.generated_at).toLocaleTimeString()}.</li>
        </ul>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Membership trend"><Trend points={d.overview.membership_trend} /></Panel>
        <Panel title="Task status">
          {[['UC tasks', t.uc], ['Village tasks', t.village]].map(([l, m]) => (
            <div key={l} className="mb-3 last:mb-0">
              <div className="flex justify-between text-[13px]"><strong>{l}</strong><span>{m.completionRate == null ? '—' : `${m.completionRate}% complete`}</span></div>
              <div className="mt-1 text-[12px]" style={{ color: C.muted }}>{m.assigned} assigned · {m.completed} completed · {m.in_progress} in progress · {m.pending_review} awaiting review · {m.overdue} overdue · {m.cancelled} cancelled</div>
              <div className="mt-1.5"><Progress value={m.completionRate} /></div>
            </div>
          ))}
        </Panel>
      </div>
      <Panel title="Coordinator performance"><PerfTable rows={d.performance.coordinators} kind="coord" /></Panel>
      <Panel title="Village Focal Person performance"><PerfTable rows={d.performance.vfps} kind="vfp" /></Panel>
    </div>
  );
}

function Reports({ d, act }) {
  const [view, setView] = useState(null);
  const [askUi, ask] = useAsk();
  const exportCsv = () => downloadCsv(`reports-${d.uc.name}.csv`, toCsv(d.reports, [
    ['kind', 'Type'], ['period', 'Month'], ['village', 'Village'], ['author', 'Author'], ['status', 'Status'], ['submitted_at', 'Submitted'], ['review_note', 'Review note'],
    ...UC_REPORT_SECTIONS.map(([k, l]) => [(r) => r.content?.[k] || '', l]), ...VILLAGE_REPORT_SECTIONS.map(([k, l]) => [(r) => r.content?.[k] || '', `Village: ${l}`]),
  ]));
  const sections = (r) => (r.kind === 'uc' ? UC_REPORT_SECTIONS : VILLAGE_REPORT_SECTIONS);
  return (
    <Panel title="Monthly reports" action={<button type="button" className={btnSoft} onClick={exportCsv}><Download size={14} aria-hidden="true" />Export CSV</button>}>
      {d.reports.length ? <ul className="divide-y divide-[#EEF2EF]">{d.reports.map(r => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]"><span><Pill>{r.kind === 'uc' ? 'UC report' : 'Village report'}</Pill> <strong className="ml-1">{r.kind === 'uc' ? d.uc.name : r.village}</strong> · {periodLabel(r.period)} · {r.author}</span><span className="flex items-center gap-2"><Pill tone={r.status === 'accepted' ? '#15803D' : r.status === 'returned' ? '#C2410C' : '#B45309'}>{REPORT_STATUS[r.status]}</Pill><button type="button" className={btnSoft} onClick={() => setView(r)}>Open</button></span></li>)}</ul> : <Empty>No reports yet.</Empty>}
      <Modal open={!!view} wide title={view ? `${view.kind === 'uc' ? d.uc.name : view.village} — ${periodLabel(view.period)}` : ''} onClose={() => setView(null)}>
        {view && (
          <div className="space-y-3">
            <dl className="space-y-2 text-[13.5px]">{sections(view).filter(([k]) => view.content?.[k]).map(([k, l]) => <div key={k}><dt className="font-bold" style={{ color: C.deep }}>{l}</dt><dd className="whitespace-pre-line text-gray-700">{view.content[k]}</dd></div>)}</dl>
            {view.review_note && <p className="rounded-lg bg-[#F5F8F6] p-3 text-[13px]"><strong>Review:</strong> {view.review_note} ({view.reviewed_by})</p>}
            {view.kind === 'uc' && view.status === 'submitted' && (
              <div className="flex justify-end gap-2">
                <button type="button" className={btnSoft} onClick={async () => { const note = await ask('Return for changes', { required: true, label: 'What needs to change?' }); if (note && await act(() => aPatch('/api/admin/uc-office/reports', { id: view.id, action: 'return', note }))) setView(null); }}>Return for changes</button>
                <button type="button" className={btnPrimary} onClick={async () => { if (await act(() => aPatch('/api/admin/uc-office/reports', { id: view.id, action: 'accept' }))) setView(null); }}>Accept</button>
              </div>
            )}
            {view.kind === 'village' && <p className="text-[12px]" style={{ color: C.muted }}>Village reports are reviewed by the UC Coordinator.</p>}
          </div>
        )}
      </Modal>
      {askUi}
    </Panel>
  );
}

function Issues({ d, act }) {
  const [askUi, ask] = useAsk();
  const set = async (i, status) => { const note = await ask(`${ISSUE_STATUS[status]} — ${i.title}`, { required: status !== 'under_review', label: 'Note for the coordinator' }); if (note !== null) act(() => aPatch('/api/admin/uc-office/issues', { id: i.id, status, note })); };
  return (
    <Panel title="Community issues">
      {d.issues.length ? <ul className="space-y-3">{d.issues.map(i => (
        <li key={i.id} className="rounded-2xl border border-[#E4E9E6] p-4">
          <div className="flex flex-wrap items-center gap-2"><Pill tone="#B45309">{i.category}</Pill><Pill tone={i.status === 'forwarded' ? '#7C3AED' : i.status === 'resolved' ? '#15803D' : '#2563EB'}>{ISSUE_STATUS[i.status]}</Pill><span className="text-[12px]" style={{ color: C.muted }}>{i.village || 'Whole UC'} · {i.reporter} · {fmtDate(i.created_at)}</span></div>
          <div className="mt-1.5 font-black" style={{ color: C.deep }}>{i.title}</div>
          <p className="mt-1 whitespace-pre-line text-[13.5px] text-gray-700">{i.description}</p>
          {i.coordinator_note && <p className="mt-1 text-[12.5px]"><strong>Coordinator:</strong> {i.coordinator_note}</p>}
          {!['resolved', 'closed'].includes(i.status) && <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={btnSoft} onClick={() => set(i, 'under_review')}>Under review</button><button type="button" className={btnPrimary} onClick={() => set(i, 'resolved')}>Resolved</button><button type="button" className={btnDanger} onClick={() => set(i, 'closed')}>Close</button></div>}
        </li>
      ))}</ul> : <Empty>No issues reported.</Empty>}
      {askUi}
    </Panel>
  );
}
