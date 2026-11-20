'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Users, UserPlus, ClipboardList, CheckCircle2, AlertTriangle, CalendarDays, Hourglass } from 'lucide-react';
import MemberShell from '@/components/member/MemberShell';
import { mGet, mPost, mPatch } from '@/components/member/memberApi';
import {
  C, fmtDate, input, btnPrimary, btnSoft, Kpi, Panel, Pill, Empty, Notice, TabBar, Modal, Field,
  TaskCard, TaskActionDialog, TaskHistory, Skeleton, Avatar, OfficeHeader,
} from '@/components/office/OfficeUI';
import {
  VFP_TITLE, VFP_TITLE_UR, ISSUE_CATEGORIES, ISSUE_STATUS, ACTIVITY_KINDS, activityLabel, VILLAGE_REPORT_SECTIONS,
  REPORT_STATUS, currentPeriod, periodLabel,
} from '@/lib/ucOffice';

/* ── Village Focal Person — Village Office ───────────────────────────────────
 *
 * Opens automatically once a Super Admin approves the member's appointment.
 * The village is the one in their ACTIVE appointment, decided on the server;
 * there is no way to ask for another village from here. Read-only over the
 * membership records: a VFP coordinates, the committee approves. */

const TABS = [
  ['overview', 'Overview'], ['members', 'Village Members'], ['tasks', 'My Tasks'], ['coordination', 'Membership Coordination'],
  ['issues', 'Community Issues'], ['announcements', 'Announcements'], ['reports', 'Monthly Reports'],
];

export default function VillageOfficePage() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [tab, setTab] = useState('overview');
  const [note, setNote] = useState({ msg: '', tone: 'ok' });
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (TABS.some(([k]) => k === t)) setTab(t); }, []);
  const load = useCallback(async () => { const r = await mGet('/api/member/village-office'); if (!r?.ok) { setErr(r); return; } setErr(null); setD(r); }, []);
  useEffect(() => { load(); }, [load]);
  const say = (msg, tone = 'ok') => setNote({ msg, tone });
  const act = async (fn) => { const r = await fn(); if (!r?.ok) { say(r?.message || 'Something went wrong.', 'err'); return false; } say(r.message || 'Saved.'); await load(); return true; };
  const counts = useMemo(() => d ? { tasks: d.tasks.filter(t => ['assigned', 'returned'].includes(t.status)).length } : {}, [d]);

  return (
    <MemberShell active="/member/village-office">
      <div className="mx-auto max-w-6xl space-y-5">
        {err && !d && <Panel><Empty>{err.message || 'The Village Office could not be loaded.'}</Empty></Panel>}
        {!d && !err && <div className="space-y-4"><Skeleton className="h-32" /><Skeleton className="h-40" /></div>}
        {d && (
          <>
            <OfficeHeader eyebrow={`${VFP_TITLE} · ${VFP_TITLE_UR}`} title={`${VFP_TITLE} — ${d.village.name}`}
              subtitle={`${d.me.full_name} · ${d.me.membership_id} · ${d.council.name} · Active since ${fmtDate(d.me.appointed_at)}`}
              person={{ name: d.me.full_name, photo: d.me.photo_url }}
              right={d.coordinators[0] && (
                <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-3 py-2">
                  <Avatar name={d.coordinators[0].name} src={d.coordinators[0].photo_url} size={36} />
                  <div className="text-[12.5px]"><div className="text-white/70">Your UC Coordinator</div><div className="font-bold">{d.coordinators[0].name}</div></div>
                </div>
              )} />
            <Notice msg={note.msg} tone={note.tone} onClose={() => setNote({ msg: '' })} />
            <TabBar tabs={TABS.map(([k, l]) => [k, l, counts[k]])} value={tab} onChange={setTab} label="Village Office sections" />
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
              {tab === 'overview' && <Overview d={d} go={setTab} />}
              {tab === 'members' && <Members />}
              {tab === 'tasks' && <Tasks d={d} act={act} />}
              {tab === 'coordination' && <Coordination d={d} act={act} />}
              {tab === 'issues' && <Issues d={d} act={act} />}
              {tab === 'announcements' && <Announcements d={d} />}
              {tab === 'reports' && <Reports d={d} act={act} />}
            </motion.div>
          </>
        )}
      </div>
    </MemberShell>
  );
}

function Overview({ d, go }) {
  const k = d.kpis;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Kpi icon={Users} label="Approved village members" value={k.approved_members} />
        <Kpi icon={UserPlus} label="New (30 days)" value={k.new_registrations_30d} hint={`${k.pending_applications} applications pending`} />
        <Kpi icon={ClipboardList} label="Assigned tasks" value={k.assigned_tasks} />
        <Kpi icon={Hourglass} label="Pending tasks" value={k.pending_tasks} hint={k.overdue_tasks ? `${k.overdue_tasks} overdue` : undefined} tone={C.gold} />
        <Kpi icon={CheckCircle2} label="Completed tasks" value={k.completed_tasks} />
        <Kpi icon={AlertTriangle} label="Issues reported" value={k.issues_reported} tone="#B45309" />
        <Kpi icon={CalendarDays} label="Activities recorded" value={k.activities} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Next tasks" action={<button type="button" className={btnSoft} onClick={() => go('tasks')}>All tasks</button>}>
          {d.tasks.filter(t => !['completed', 'cancelled'].includes(t.status)).slice(0, 4).map(t => (
            <div key={t.id} className="flex justify-between gap-2 border-b border-[#EEF2EF] py-2 text-[13.5px] last:border-0"><span className="font-semibold">{t.title}</span><span style={{ color: t.effective_status === 'overdue' ? '#B91C1C' : C.muted }}>due {fmtDate(t.due_date)}</span></div>
          ))}
          {!d.tasks.some(t => !['completed', 'cancelled'].includes(t.status)) && <Empty>No open tasks. Well done.</Empty>}
        </Panel>
        <Panel title="Latest from your UC" action={<button type="button" className={btnSoft} onClick={() => go('announcements')}>All</button>}>
          {d.announcements.slice(0, 3).map(a => <div key={a.id} className="border-b border-[#EEF2EF] py-2 last:border-0"><div className="font-bold" style={{ color: C.deep }}>{a.title}</div><div className="text-[12px]" style={{ color: C.muted }}>{fmtDate(a.created_at)}</div></div>)}
          {!d.announcements.length && <Empty>No announcements yet.</Empty>}
        </Panel>
      </div>
      <Panel title="What a Village Focal Person does">
        <ul className="grid gap-2 text-[13.5px] sm:grid-cols-2">
          {['Coordinate with registered members of the village', 'Carry out tasks from your UC Coordinator and submit progress', 'Record awareness activities and member follow-ups',
            'Report village issues to your UC Coordinator', 'Submit a monthly village report', 'Membership approvals and records stay with the membership committee'].map(x => <li key={x} className="rounded-xl bg-[#F5F8F6] px-3 py-2">{x}</li>)}
        </ul>
      </Panel>
    </div>
  );
}

function Members() {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [sort, setSort] = useState('name'); const [r, setR] = useState(null);
  useEffect(() => { const t = setTimeout(() => mGet(`/api/member/village-office/members?q=${encodeURIComponent(q)}&page=${page}&sort=${sort}`).then(setR), 250); return () => clearTimeout(t); }, [q, page, sort]);
  return (
    <Panel title="Village membership directory">
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label="Search members" className={`${input} max-w-xs`} placeholder="Search name, ID, profession…" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
        <select aria-label="Sort" className={`${input} max-w-[160px]`} value={sort} onChange={e => setSort(e.target.value)}><option value="name">Name A–Z</option><option value="newest">Newest first</option></select>
      </div>
      {!r ? <Skeleton className="h-40" /> : !r.ok ? <Empty>{r.message}</Empty> : (
        <>
          <p className="mb-2 text-[13px]" style={{ color: C.muted }}>{r.total} approved member{r.total === 1 ? '' : 's'}. Contact details are not shown here; reach members through TNR channels.</p>
          {r.members.length ? (
            <ul className="divide-y divide-[#EEF2EF] overflow-hidden rounded-2xl border border-[#E4E9E6]">
              {r.members.map(m => (
                <li key={m.id} className="flex items-center gap-3 p-3">
                  <Avatar name={m.full_name} src={m.photo_url} />
                  <div className="min-w-0 flex-1"><div className="truncate font-bold" style={{ color: C.deep }}>{m.full_name}</div><div className="truncate text-[12.5px]" style={{ color: C.muted }}>{m.membership_id} · {m.education_level || 'Education not stated'}{m.profession ? ` · ${m.profession === 'Other' ? m.profession_other : m.profession}` : ''}</div></div>
                  <span className="hidden text-[12px] sm:block" style={{ color: C.muted }}>{m.status === 'active' ? 'Active' : 'Approved'} · {fmtDate(m.approved_at || m.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <Empty>No members match.</Empty>}
          {r.pages > 1 && <div className="mt-3 flex items-center justify-center gap-2 text-[13px]"><button type="button" className={btnSoft} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {r.page} of {r.pages}</span><button type="button" className={btnSoft} disabled={page >= r.pages} onClick={() => setPage(p => p + 1)}>Next</button></div>}
        </>
      )}
    </Panel>
  );
}

function Tasks({ d, act }) {
  const [dlg, setDlg] = useState(null); const [hist, setHist] = useState(null);
  const actions = (t) => [
    ['assigned', 'returned'].includes(t.status) && { key: 'start', label: 'Start' },
    ['assigned', 'in_progress', 'returned'].includes(t.status) && { key: 'progress', label: 'Record progress' },
    ['assigned', 'in_progress', 'returned'].includes(t.status) && { key: 'submit', label: 'Submit for review', tone: 'primary' },
  ].filter(Boolean);
  const showHistory = async (task) => { setHist({ task, updates: null }); const r = await mGet(`/api/member/village-office/tasks?id=${task.id}`); setHist({ task, updates: r?.updates || [] }); };
  return (
    <Panel title="My tasks">
      <p className="mb-3 text-[12.5px]" style={{ color: C.muted }}>Your UC Coordinator reviews what you submit. A task counts as completed once they approve it.</p>
      {d.tasks.length ? <ul className="space-y-3">{d.tasks.map(t => <TaskCard key={t.id} task={t} actions={actions(t)} onAction={(task, action) => setDlg({ task, action })} onHistory={showHistory} />)}</ul> : <Empty>No tasks assigned yet.</Empty>}
      <TaskActionDialog state={dlg} onClose={() => setDlg(null)} onSubmit={async ({ note, evidence_url }) => { if (await act(() => mPatch('/api/member/village-office/tasks', { id: dlg.task.id, action: dlg.action, note, evidence_url }))) setDlg(null); }} />
      <Modal open={!!hist} title={hist ? `History — ${hist.task.title}` : ''} onClose={() => setHist(null)}>{hist && <TaskHistory updates={hist.updates} />}</Modal>
    </Panel>
  );
}

function Coordination({ d, act }) {
  const [f, setF] = useState({ kind: 'follow_up', title: '', activity_date: new Date().toISOString().slice(0, 10), attendance: '', notes: '', member_id: '' });
  const [members, setMembers] = useState([]);
  useEffect(() => { mGet('/api/member/village-office/members?page=1').then(r => setMembers(r?.members || [])); }, []);
  const set = (k) => (e) => setF(s => ({ ...s, [k]: e.target.value }));
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Record coordination">
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act(() => mPost('/api/member/village-office/activities', { ...f, member_id: f.kind === 'follow_up' ? f.member_id : null }))) setF(s => ({ ...s, title: '', notes: '', attendance: '' })); }}>
          <Field label="Type">{(id) => <select id={id} className={input} value={f.kind} onChange={set('kind')}>{ACTIVITY_KINDS.map(a => <option key={a.key} value={a.key}>{a.label}</option>)}</select>}</Field>
          {f.kind === 'follow_up' && <Field label="Member (optional)">{(id) => <select id={id} className={input} value={f.member_id} onChange={set('member_id')}><option value="">—</option>{members.map(m => <option key={m.id} value={m.id}>{m.full_name} · {m.membership_id}</option>)}</select>}</Field>}
          <Field label="Title">{(id) => <input id={id} className={input} value={f.title} onChange={set('title')} required maxLength={160} />}</Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date">{(id) => <input id={id} type="date" className={input} value={f.activity_date} onChange={set('activity_date')} required />}</Field>
            <Field label="Attendance (optional)">{(id) => <input id={id} type="number" min="0" className={input} value={f.attendance} onChange={set('attendance')} />}</Field>
          </div>
          <Field label="Notes">{(id) => <textarea id={id} rows={3} className={input} value={f.notes} onChange={set('notes')} maxLength={3000} />}</Field>
          <div className="flex justify-end"><button type="submit" className={btnPrimary}>Save</button></div>
        </form>
        <p className="mt-3 text-[12.5px]" style={{ color: C.muted }}>Need a member's record corrected? Report it under Community Issues → “Membership Record Correction”. Online meetings: <a href="/member/meetings" className="font-bold underline">My Meetings</a>.</p>
      </Panel>
      <Panel title="Recorded">
        {d.activities.length ? <ul className="divide-y divide-[#EEF2EF]">{d.activities.map(a => <li key={a.id} className="py-2.5 text-[13.5px]"><div className="flex flex-wrap justify-between gap-2"><span><Pill>{activityLabel(a.kind)}</Pill> <strong className="ml-1">{a.title}</strong></span><span style={{ color: C.muted }}>{fmtDate(a.activity_date)}{a.attendance != null ? ` · ${a.attendance} attended` : ''}</span></div>{a.notes && <p className="mt-1 text-gray-600">{a.notes}</p>}</li>)}</ul> : <Empty>Nothing recorded yet.</Empty>}
      </Panel>
    </div>
  );
}

function Issues({ d, act }) {
  const [f, setF] = useState({ category: ISSUE_CATEGORIES[0], title: '', description: '', evidence_url: '' });
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Report a village issue">
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act(() => mPost('/api/member/village-office/issues', f))) setF({ category: f.category, title: '', description: '', evidence_url: '' }); }}>
          <Field label="Category">{(id) => <select id={id} className={input} value={f.category} onChange={e => setF(s => ({ ...s, category: e.target.value }))}>{ISSUE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>}</Field>
          <Field label="Title">{(id) => <input id={id} className={input} value={f.title} onChange={e => setF(s => ({ ...s, title: e.target.value }))} required maxLength={160} />}</Field>
          <Field label="Description">{(id) => <textarea id={id} rows={4} className={input} value={f.description} onChange={e => setF(s => ({ ...s, description: e.target.value }))} required maxLength={4000} />}</Field>
          <Field label="Supporting document link (optional)" hint="A shared photo or document — https:// only.">{(id) => <input id={id} className={input} value={f.evidence_url} onChange={e => setF(s => ({ ...s, evidence_url: e.target.value }))} placeholder="https://" />}</Field>
          <div className="flex justify-end"><button type="submit" className={btnPrimary}>Send to UC Coordinator</button></div>
        </form>
        <p className="mt-3 text-[12.5px]" style={{ color: C.muted }}>Issues go to your UC Coordinator, who may forward them to the CEC. They are never published automatically.</p>
      </Panel>
      <Panel title="My reported issues">
        {d.issues.length ? <ul className="space-y-3">{d.issues.map(i => <li key={i.id} className="rounded-xl border border-[#E4E9E6] p-3"><div className="flex flex-wrap items-center gap-2"><Pill tone="#B45309">{i.category}</Pill><Pill tone={i.status === 'resolved' ? '#15803D' : '#2563EB'}>{ISSUE_STATUS[i.status]}</Pill></div><div className="mt-1 font-bold" style={{ color: C.deep }}>{i.title}</div><div className="text-[12px]" style={{ color: C.muted }}>{fmtDate(i.created_at)}</div>{i.coordinator_note && <p className="mt-1 text-[12.5px]"><strong>Coordinator:</strong> {i.coordinator_note}</p>}</li>)}</ul> : <Empty>No issues reported yet.</Empty>}
      </Panel>
    </div>
  );
}

function Announcements({ d }) {
  return (
    <Panel title={`Announcements from ${d.council.name}`}>
      {d.announcements.length ? <ul className="space-y-3">{d.announcements.map(a => <li key={a.id} className="rounded-xl bg-[#F5F8F6] p-3"><div className="text-[12px]" style={{ color: C.muted }}>{fmtDate(a.created_at)}</div><div className="font-bold" style={{ color: C.deep }}>{a.title}</div><p className="whitespace-pre-line text-[13.5px] text-gray-700">{a.body}</p></li>)}</ul> : <Empty>No announcements yet.</Empty>}
    </Panel>
  );
}

function Reports({ d, act }) {
  const [period, setPeriod] = useState(currentPeriod());
  const [content, setContent] = useState({});
  const [view, setView] = useState(null);
  const months = useMemo(() => { const out = []; const now = new Date(); for (let i = 0; i < 6; i++) { const x = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); out.push(x.toISOString().slice(0, 7)); } return out; }, []);
  const existing = d.reports.find(r => r.period === period);
  const locked = existing && existing.status !== 'returned';
  useEffect(() => { setContent(existing?.status === 'returned' ? existing.content || {} : {}); }, [period, existing]);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Panel title="Village monthly report">
        <div className="space-y-3">
          <Field label="Reporting month">{(id) => <select id={id} className={input} value={period} onChange={e => setPeriod(e.target.value)}>{months.map(m => <option key={m} value={m}>{periodLabel(m)}</option>)}</select>}</Field>
          {existing?.status === 'returned' && <Notice tone="err" msg={`Returned by your coordinator: ${existing.review_note || 'please revise.'}`} />}
          {locked ? <Empty>The report for {periodLabel(period)} has been submitted ({REPORT_STATUS[existing.status]}).</Empty> : (
            <>
              {VILLAGE_REPORT_SECTIONS.map(([k, l]) => <Field key={k} label={l}>{(id) => <textarea id={id} rows={2} className={input} value={content[k] || ''} onChange={e => setContent(c => ({ ...c, [k]: e.target.value }))} maxLength={4000} />}</Field>)}
              <div className="flex justify-end"><button type="button" className={btnPrimary} onClick={() => act(() => mPost('/api/member/village-office/reports', { period, content }))}>Submit to UC Coordinator</button></div>
            </>
          )}
        </div>
      </Panel>
      <Panel title="History">
        {d.reports.length ? <ul className="space-y-2">{d.reports.map(r => <li key={r.id}><button type="button" onClick={() => setView(r)} className="flex w-full justify-between gap-2 rounded-xl bg-[#F5F8F6] px-3 py-2 text-left text-[13.5px]"><span className="font-bold">{periodLabel(r.period)}</span><Pill tone={r.status === 'accepted' ? '#15803D' : r.status === 'returned' ? '#C2410C' : '#B45309'}>{REPORT_STATUS[r.status]}</Pill></button></li>)}</ul> : <Empty>No reports yet.</Empty>}
      </Panel>
      <Modal open={!!view} wide title={view ? `${d.village.name} — ${periodLabel(view.period)}` : ''} onClose={() => setView(null)}>
        {view && <dl className="space-y-2 text-[13.5px]">{VILLAGE_REPORT_SECTIONS.filter(([k]) => view.content?.[k]).map(([k, l]) => <div key={k}><dt className="font-bold" style={{ color: C.deep }}>{l}</dt><dd className="whitespace-pre-line text-gray-700">{view.content[k]}</dd></div>)}{view.review_note && <p className="rounded-lg bg-[#F5F8F6] p-3"><strong>Coordinator:</strong> {view.review_note}</p>}</dl>}
      </Modal>
    </div>
  );
}
