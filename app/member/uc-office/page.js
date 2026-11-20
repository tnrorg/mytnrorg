'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Users, MapPin, UserCheck, ClipboardList, AlertTriangle, FileText, UserPlus, Hourglass, CheckCircle2, CalendarDays, Megaphone, Download } from 'lucide-react';
import MemberShell from '@/components/member/MemberShell';
import { mGet, mPost, mPatch } from '@/components/member/memberApi';
import {
  C, fmtDate, input, btnPrimary, btnSoft, btnDanger, Kpi, Panel, Pill, Empty, Notice, TabBar, Modal, Field, BarList, Trend,
  Progress, TaskCard, TaskActionDialog, TaskHistory, TaskForm, Skeleton, Avatar, OfficeHeader, downloadCsv, useAsk,
} from '@/components/office/OfficeUI';
import {
  SEAT, NOMINATION_STATUS, NOMINATION_KINDS, ISSUE_CATEGORIES, ISSUE_STATUS, ACTIVITY_KINDS, activityLabel,
  UC_REPORT_SECTIONS, VILLAGE_REPORT_SECTIONS, REPORT_STATUS, currentPeriod, periodLabel, toCsv, VFP_TITLE, VFP_TITLE_UR,
} from '@/lib/ucOffice';

/* ── UC Coordinator — UC Office ─────────────────────────────────────────────
 *
 * Opens automatically once an admin appoints the member (an active row in
 * uc_coordinator_assignments). Everything shown is what the server returned
 * for THEIR council; the server re-checks the appointment on every request,
 * so nothing here can widen what they see. */

const TABS = [
  ['overview', 'Overview'], ['members', 'UC Members'], ['villages', 'Villages'], ['vfps', 'Village Focal Persons'],
  ['registrations', 'Registrations'], ['tasks', 'Tasks'], ['activities', 'Activities'], ['issues', 'Community Issues'],
  ['announcements', 'Announcements'], ['reports', 'Reports'],
];
const SEAT_TONE = { none: '#6B7280', pending: '#B45309', active: '#15803D', rejected: '#B91C1C', vacant: '#9A3412' };

export default function UcOfficePage() {
  const [uc, setUc] = useState('');
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [tab, setTab] = useState('overview');
  const [note, setNote] = useState({ msg: '', tone: 'ok' });

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (TABS.some(([k]) => k === t)) setTab(t);
  }, []);

  const load = useCallback(async () => {
    const r = await mGet(`/api/member/uc-office${uc ? `?uc=${uc}` : ''}`);
    if (!r?.ok) { setErr(r); return; }
    setErr(null); setD(r);
  }, [uc]);
  useEffect(() => { load(); }, [load]);

  const say = (msg, tone = 'ok') => { setNote({ msg, tone }); if (tone === 'ok') setTimeout(() => setNote(n => (n.msg === msg ? { msg: '' } : n)), 4000); };
  const act = async (fn) => { const r = await fn(); if (!r?.ok) { say(r?.message || 'Something went wrong.', 'err'); return false; } say(r.message || 'Saved.'); await load(); return true; };

  const ucParam = d?.council?.id;
  const counts = useMemo(() => d ? {
    vfps: d.nominations.filter(n => n.status === 'clarification').length,
    tasks: d.village_tasks.filter(t => t.status === 'pending_review').length + d.my_tasks.filter(t => ['assigned', 'returned'].includes(t.status)).length,
    issues: d.overview.kpis.open_issues,
  } : {}, [d]);

  return (
    <MemberShell active="/member/uc-office">
      <div className="mx-auto max-w-6xl space-y-5">
        {err && !d && (
          <Panel><Empty>{err.message || 'The UC Office could not be loaded.'}</Empty></Panel>
        )}
        {!d && !err && <div className="space-y-4"><Skeleton className="h-32" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}</div></div>}
        {d && (
          <>
            <OfficeHeader eyebrow={`${d.me.designation_label} · TNR`} title={d.council.name}
              subtitle={`${d.me.full_name} · ${d.me.membership_id}`} person={{ name: d.me.full_name, photo: d.me.photo_url }}
              right={d.offices.length > 1 && (
                <label className="text-[12px] text-white/80">Union Council
                  <select className="mt-1 block rounded-xl border-0 bg-white/15 px-3 py-2 text-[14px] font-bold text-white" value={d.council.id} onChange={e => { setD(null); setUc(e.target.value); }}>
                    {d.offices.map(o => <option key={o.id} value={o.id} className="text-black">{o.name}</option>)}
                  </select>
                </label>
              )} />
            <Notice msg={note.msg} tone={note.tone} onClose={() => setNote({ msg: '' })} />
            <TabBar tabs={TABS.map(([k, l]) => [k, l, counts[k]])} value={tab} onChange={setTab} label="UC Office sections" />
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
              {tab === 'overview' && <Overview d={d} go={setTab} />}
              {tab === 'members' && <Members uc={ucParam} villages={d.overview.villages} />}
              {tab === 'villages' && <Villages d={d} uc={ucParam} act={act} />}
              {tab === 'vfps' && <Vfps d={d} />}
              {tab === 'registrations' && <Registrations uc={ucParam} />}
              {tab === 'tasks' && <Tasks d={d} uc={ucParam} act={act} />}
              {tab === 'activities' && <Activities d={d} uc={ucParam} act={act} />}
              {tab === 'issues' && <Issues d={d} uc={ucParam} act={act} />}
              {tab === 'announcements' && <Announcements d={d} uc={ucParam} act={act} />}
              {tab === 'reports' && <Reports d={d} uc={ucParam} act={act} />}
            </motion.div>
          </>
        )}
      </div>
    </MemberShell>
  );
}

function Overview({ d, go }) {
  const k = d.overview.kpis;
  const t = d.overview.tasks;
  const myOpen = d.my_tasks.filter(x => !['completed', 'cancelled'].includes(x.status)).length;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kpi icon={Users} label="Approved UC members" value={k.approved_members} />
        <Kpi icon={MapPin} label="Villages" value={k.villages} />
        <Kpi icon={UserPlus} label="New (30 days)" value={k.new_registrations_30d} hint={`${k.pending_applications} applications pending`} />
        <Kpi icon={UserCheck} label="Active VFPs" value={k.active_vfps} hint={`${k.vacant_vfps} vacant`} />
        <Kpi icon={Hourglass} label="Pending VFP nominations" value={k.pending_nominations} tone={C.gold} />
        <Kpi icon={ClipboardList} label="Village tasks" value={t.village.assigned} hint={`${t.village.pending} open · ${t.village.overdue} overdue`} />
        <Kpi icon={CheckCircle2} label="Completed tasks" value={t.village.completed} hint={t.village.completionRate == null ? 'No tasks yet' : `${t.village.completionRate}% completion`} />
        <Kpi icon={ClipboardList} label="My tasks from TNR" value={myOpen} hint="open" />
        <Kpi icon={AlertTriangle} label="Open community issues" value={k.open_issues} tone="#B45309" />
        <Kpi icon={FileText} label="Reports to review" value={k.reports_awaiting_review} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Membership growth"><Trend points={d.overview.membership_trend} /></Panel>
        <Panel title="Village coverage" action={<button type="button" className={btnSoft} onClick={() => go('villages')}>All villages</button>}>
          <ul className="space-y-2.5">
            {d.overview.villages.slice(0, 8).map(v => (
              <li key={v.id} className="flex items-center justify-between gap-3 text-[13.5px]">
                <span className="truncate font-semibold">{v.name}</span>
                <span className="flex items-center gap-2"><span style={{ color: C.muted }}>{v.approved_members} members</span><Pill tone={SEAT_TONE[v.seat]}>{SEAT[v.seat]}</Pill></span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="My UC team">
        <ul className="grid gap-3 sm:grid-cols-2">
          {d.overview.coordinators.map(c => (
            <li key={c.id} className="flex items-center gap-3 rounded-xl bg-[#F5F8F6] p-3">
              <Avatar name={c.member?.full_name} src={c.member?.photo_url} />
              <div><div className="font-bold" style={{ color: C.deep }}>{c.member?.full_name}</div><div className="text-[12.5px]" style={{ color: C.muted }}>{c.designation.replace('_', ' ')} · since {fmtDate(c.appointed_on)}</div></div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Members({ uc, villages, fixedVillage }) {
  const [q, setQ] = useState(''); const [village, setVillage] = useState(fixedVillage || ''); const [page, setPage] = useState(1); const [sort, setSort] = useState('name');
  const [r, setR] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => {
      mGet(`/api/member/uc-office/members?uc=${uc}&village=${village}&q=${encodeURIComponent(q)}&page=${page}&sort=${sort}`).then(setR);
    }, 250);
    return () => clearTimeout(t);
  }, [uc, village, q, page, sort]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input aria-label="Search members" className={`${input} max-w-xs`} placeholder="Search name, ID, profession…" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
        {!fixedVillage && (
          <select aria-label="Village" className={`${input} max-w-[220px]`} value={village} onChange={e => { setVillage(e.target.value); setPage(1); }}>
            <option value="">All villages</option>{villages.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        )}
        <select aria-label="Sort" className={`${input} max-w-[160px]`} value={sort} onChange={e => setSort(e.target.value)}>
          <option value="name">Name A–Z</option><option value="newest">Newest first</option>
        </select>
      </div>
      {!r && <Skeleton className="h-40" />}
      {r && !r.ok && <Empty>{r.message}</Empty>}
      {r?.ok && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div>
            <p className="mb-2 text-[13px]" style={{ color: C.muted }}>{r.summary.total} approved member{r.summary.total === 1 ? '' : 's'}</p>
            {r.members.length ? (
              <ul className="divide-y divide-[#EEF2EF] overflow-hidden rounded-2xl border border-[#E4E9E6] bg-white">
                {r.members.map(m => (
                  <li key={m.id} className="flex items-center gap-3 p-3">
                    <Avatar name={m.full_name} src={m.photo_url} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold" style={{ color: C.deep }}>{m.full_name}</div>
                      <div className="truncate text-[12.5px]" style={{ color: C.muted }}>{m.membership_id} · {m.village || '—'} · {m.education_level || 'Education not stated'}{m.profession ? ` · ${m.profession === 'Other' ? m.profession_other : m.profession}` : ''}</div>
                    </div>
                    <span className="hidden text-[12px] sm:block" style={{ color: C.muted }}>Joined {fmtDate(m.approved_at || m.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty>No members match.</Empty>}
            {r.pages > 1 && (
              <div className="mt-3 flex items-center justify-center gap-2 text-[13px]">
                <button type="button" className={btnSoft} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
                <span>Page {r.page} of {r.pages}</span>
                <button type="button" className={btnSoft} disabled={page >= r.pages} onClick={() => setPage(p => p + 1)}>Next</button>
              </div>
            )}
          </div>
          <div className="space-y-4">
            <Panel title="Education"><BarList rows={r.summary.education} /></Panel>
            <Panel title="Professional fields"><BarList rows={r.summary.profession} /></Panel>
          </div>
        </div>
      )}
    </div>
  );
}

function Villages({ d, uc, act }) {
  const [open, setOpen] = useState(null);
  const v = open && d.overview.villages.find(x => x.id === open);
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {d.overview.villages.map(x => (
          <motion.li key={x.id} whileHover={{ y: -3 }} className="rounded-2xl border border-[#E4E9E6] bg-white p-4">
            <button type="button" className="w-full text-left" onClick={() => setOpen(x.id)}>
              <div className="flex items-start justify-between gap-2">
                <div><div className="text-[16px] font-black" style={{ color: C.deep }}>{x.name}</div><div className="text-[12px]" style={{ color: C.muted }}>{d.council.name}</div></div>
                <Pill tone={SEAT_TONE[x.seat]}>{SEAT[x.seat]}</Pill>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[['Members', x.approved_members], ['New 30d', x.recent_registrations], ['Tasks', x.tasks.assigned]].map(([l, n]) => (
                  <div key={l} className="rounded-xl bg-[#F5F8F6] py-2"><div className="text-[17px] font-black" style={{ color: C.deep }}>{n}</div><div className="text-[11px]" style={{ color: C.muted }}>{l}</div></div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 text-[13px]">
                {x.vfp ? <><Avatar name={x.vfp.full_name} src={x.vfp.photo_url} size={28} /><span><strong>{x.vfp.full_name}</strong> · {VFP_TITLE}</span></>
                  : x.open_nomination ? <span style={{ color: '#B45309' }}>Nominated: {x.open_nomination.member?.full_name}</span>
                  : <span style={{ color: C.muted }}>No Village Focal Person</span>}
              </div>
            </button>
          </motion.li>
        ))}
      </ul>
      {!d.overview.villages.length && <Empty>No official villages are recorded for this Union Council yet. The TNR administration adds them in Membership → Areas.</Empty>}
      <Modal open={!!v} wide title={v ? `${v.name} — village details` : ''} onClose={() => setOpen(null)}>
        {v && <VillageDetail v={v} d={d} uc={uc} act={act} />}
      </Modal>
    </>
  );
}

function VillageDetail({ v, d, uc, act }) {
  const [mode, setMode] = useState(null);   // 'nominate' | 'replace' | 'revoke' | 'respond'
  const tasks = d.village_tasks.filter(t => t.village_id === v.id);
  const noms = d.nominations.filter(n => n.village_id === v.id);
  const open = v.open_nomination;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#F5F8F6] p-4">
        <div className="text-[11.5px] font-bold uppercase tracking-[.12em]" style={{ color: C.goldInk }}>{VFP_TITLE} · <span lang="ur" dir="rtl">{VFP_TITLE_UR}</span></div>
        {v.vfp ? (
          <div className="mt-2 flex items-center gap-3"><Avatar name={v.vfp.full_name} src={v.vfp.photo_url} /><div><div className="font-black" style={{ color: C.deep }}>{v.vfp.full_name}</div><div className="text-[12.5px]" style={{ color: C.muted }}>{v.vfp.membership_id} · appointed {fmtDate(v.vfp.appointed_at)}</div></div></div>
        ) : <p className="mt-1 text-[14px]" style={{ color: C.muted }}>{SEAT[v.seat]}</p>}
        {open && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px]">
            <strong>{NOMINATION_KINDS[open.kind]}</strong> — {open.member?.full_name} · {NOMINATION_STATUS[open.status]}
            {open.status === 'clarification' && open.review_note && <p className="mt-1"><strong>Super Admin asks:</strong> {open.review_note}</p>}
            <div className="mt-2 flex gap-2">
              {open.status === 'clarification' && <button type="button" className={btnPrimary} onClick={() => setMode('respond')}>Respond</button>}
              <button type="button" className={btnSoft} onClick={() => act(() => mPost('/api/member/uc-office/nominations', { uc, action: 'withdraw', id: open.id }))}>Withdraw</button>
            </div>
          </div>
        )}
        {!open && (
          <div className="mt-3 flex flex-wrap gap-2">
            {!v.vfp && <button type="button" className={btnPrimary} onClick={() => setMode('nominate')}>Nominate VFP</button>}
            {v.vfp && <button type="button" className={btnSoft} onClick={() => setMode('replace')}>Request replacement</button>}
            {v.vfp && <button type="button" className={btnDanger} onClick={() => setMode('revoke')}>Request revocation</button>}
          </div>
        )}
        <p className="mt-2 text-[12px]" style={{ color: C.muted }}>Nominations take effect only after Super Admin approval.</p>
      </div>
      {mode && <NominationForm mode={mode} v={v} uc={uc} act={act} done={() => setMode(null)} />}
      <Members uc={uc} villages={[]} fixedVillage={v.id} />
      <Panel title={`Tasks (${tasks.length})`}>{tasks.length ? <ul className="space-y-2">{tasks.map(t => <li key={t.id} className="flex justify-between gap-2 text-[13.5px]"><span>{t.title}</span><span style={{ color: C.muted }}>{t.effective_status.replace('_', ' ')} · due {fmtDate(t.due_date)}</span></li>)}</ul> : <Empty>No tasks for this village yet.</Empty>}</Panel>
      {noms.length > 0 && <Panel title="Nomination history"><ul className="space-y-1.5 text-[13px]">{noms.map(n => <li key={n.id}>{fmtDate(n.created_at)} — {NOMINATION_KINDS[n.kind]}: <strong>{n.member?.full_name}</strong> · {NOMINATION_STATUS[n.status]}{n.review_note ? ` — “${n.review_note}”` : ''}</li>)}</ul></Panel>}
    </div>
  );
}

function NominationForm({ mode, v, uc, act, done }) {
  const [q, setQ] = useState(''); const [list, setList] = useState(null); const [pick, setPick] = useState(null);
  const [reason, setReason] = useState(''); const [details, setDetails] = useState(''); const [busy, setBusy] = useState(false);
  const needsMember = mode === 'nominate' || mode === 'replace';
  useEffect(() => {
    if (!needsMember) return;
    const t = setTimeout(() => mGet(`/api/member/uc-office/nominations?uc=${uc}&village=${v.id}&q=${encodeURIComponent(q)}`).then(r => setList(r?.ok ? r.members : [])), 250);
    return () => clearTimeout(t);
  }, [q, uc, v.id, needsMember]);
  const submit = async () => {
    setBusy(true);
    const body = mode === 'respond' ? { uc, action: 'respond', id: v.open_nomination.id, reason, details }
      : mode === 'revoke' ? { uc, action: 'revoke_request', village_id: v.id, reason, details }
      : { uc, action: 'nominate', replace: mode === 'replace', village_id: v.id, member_id: pick?.id, reason, details };
    const okd = await act(() => mPost('/api/member/uc-office/nominations', body));
    setBusy(false); if (okd) done();
  };
  const title = { nominate: `Nominate the ${VFP_TITLE}`, replace: 'Request a replacement', revoke: 'Request revocation', respond: 'Respond to the Super Admin' }[mode];
  return (
    <Panel title={title}>
      <div className="space-y-3">
        <div className="grid gap-2 text-[13px] sm:grid-cols-2"><div><strong>Union Council:</strong> auto-filled</div><div><strong>Village:</strong> {v.name}</div></div>
        {needsMember && (
          <>
            <Field label="Search eligible members of this village">{(id) => <input id={id} className={input} value={q} onChange={e => setQ(e.target.value)} placeholder="Name or membership ID" />}</Field>
            <ul className="max-h-56 space-y-1 overflow-y-auto">
              {(list || []).map(m => (
                <li key={m.id}><button type="button" onClick={() => setPick(m)} aria-pressed={pick?.id === m.id}
                  className={`flex w-full items-center gap-3 rounded-xl p-2 text-left ${pick?.id === m.id ? 'bg-[#0B6B4F] text-white' : 'hover:bg-[#F5F8F6]'}`}>
                  <Avatar name={m.full_name} src={m.photo_url} size={32} />
                  <span className="min-w-0"><span className="block font-bold">{m.full_name}</span><span className="block text-[12px] opacity-80">{m.membership_id} · {[m.education_level, m.profession].filter(Boolean).join(' · ') || '—'}</span></span>
                </button></li>
              ))}
              {list && !list.length && <li><Empty>No eligible approved members registered in {v.name}.</Empty></li>}
            </ul>
          </>
        )}
        <Field label={mode === 'revoke' ? 'Reason for revocation' : mode === 'respond' ? 'Your answer' : 'Nomination reason'}>{(id) => <textarea id={id} rows={3} className={input} value={reason} onChange={e => setReason(e.target.value)} maxLength={2000} />}</Field>
        <Field label="Supporting details (optional)">{(id) => <textarea id={id} rows={2} className={input} value={details} onChange={e => setDetails(e.target.value)} maxLength={2000} />}</Field>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSoft} onClick={done}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={busy || reason.trim().length < 10 || (needsMember && !pick)} onClick={submit}>{busy ? 'Submitting…' : 'Submit for Super Admin approval'}</button>
        </div>
      </div>
    </Panel>
  );
}

function Vfps({ d }) {
  const rows = d.performance;
  const villages = d.overview.villages;
  return (
    <div className="space-y-5">
      <Panel title="Village Focal Person performance">
        <p className="mb-3 text-[12.5px]" style={{ color: C.muted }}>Completion rate = tasks approved as completed ÷ tasks assigned (cancelled excluded). Submitted work awaiting your review is not counted as completed.</p>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead><tr className="text-left" style={{ color: C.muted }}>{['VFP', 'Village', 'Assigned', 'Completed', 'Pending', 'Overdue', 'Completion', 'On time', 'Reports', 'Follow-ups', 'Issues'].map(h => <th key={h} className="px-2 py-2 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map(p => (
                  <tr key={p.member_id} className="border-t border-[#EEF2EF]">
                    <td className="px-2 py-2 font-bold" style={{ color: C.deep }}>{p.name}</td><td className="px-2 py-2">{p.village}</td>
                    <td className="px-2 py-2">{p.tasks.assigned}</td><td className="px-2 py-2">{p.tasks.completed}</td><td className="px-2 py-2">{p.tasks.pending}</td>
                    <td className="px-2 py-2" style={{ color: p.tasks.overdue ? '#B91C1C' : undefined }}>{p.tasks.overdue}</td>
                    <td className="px-2 py-2 w-28">{p.tasks.completionRate == null ? '—' : <><div className="mb-1">{p.tasks.completionRate}%</div><Progress value={p.tasks.completionRate} /></>}</td>
                    <td className="px-2 py-2">{p.tasks.onTimeRate == null ? '—' : `${p.tasks.onTimeRate}%`}</td>
                    <td className="px-2 py-2">{p.reports_submitted}</td><td className="px-2 py-2">{p.follow_ups}</td><td className="px-2 py-2">{p.issues_submitted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>No Village Focal Persons are active yet. Nominate one from Villages.</Empty>}
      </Panel>
      <Panel title="Village comparison">
        <p className="mb-3 text-[12.5px]" style={{ color: C.muted }}>Membership growth reflects everyone who registered in the village; it is shown beside, not credited to, the VFP.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead><tr className="text-left" style={{ color: C.muted }}>{['Village', 'Approved members', 'New (30 days)', 'Tasks completed', 'Activities recorded', 'VFP'].map(h => <th key={h} className="px-2 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{villages.map(v => <tr key={v.id} className="border-t border-[#EEF2EF]"><td className="px-2 py-2 font-bold">{v.name}</td><td className="px-2 py-2">{v.approved_members}</td><td className="px-2 py-2">{v.recent_registrations}</td><td className="px-2 py-2">{v.tasks.completed}/{v.tasks.assigned}</td><td className="px-2 py-2">{v.activities}</td><td className="px-2 py-2">{v.vfp?.full_name || '—'}</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function Registrations({ uc }) {
  const [r, setR] = useState(null);
  useEffect(() => { mGet(`/api/member/uc-office/members?uc=${uc}&view=pending`).then(setR); }, [uc]);
  return (
    <Panel title="Applications awaiting a decision">
      <p className="mb-3 text-[12.5px]" style={{ color: C.muted }}>Membership applications naming your Union Council that the membership committee has not decided yet. Coordinators monitor; the committee approves.</p>
      {!r ? <Skeleton className="h-24" /> : r.applications?.length ? (
        <ul className="divide-y divide-[#EEF2EF]">{r.applications.map(a => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2.5 text-[13.5px]"><span><strong>{a.full_name}</strong> · {a.village || 'village not given'}</span><span style={{ color: C.muted }}>{a.status.replace(/_/g, ' ')} · {fmtDate(a.created_at)}</span></li>)}</ul>
      ) : <Empty>No applications are waiting.</Empty>}
    </Panel>
  );
}

function useTaskActions(uc, act) {
  const [dlg, setDlg] = useState(null);
  const [hist, setHist] = useState(null);
  const run = async ({ note, evidence_url }) => {
    const okd = await act(() => mPatch('/api/member/uc-office/tasks', { uc, id: dlg.task.id, action: dlg.action, note, evidence_url }));
    if (okd) setDlg(null);
  };
  const showHistory = async (task) => { setHist({ task, updates: null }); const r = await mGet(`/api/member/uc-office/tasks?uc=${uc}&id=${task.id}`); setHist({ task, updates: r?.updates || [] }); };
  const ui = (
    <>
      <TaskActionDialog state={dlg} onClose={() => setDlg(null)} onSubmit={run} />
      <Modal open={!!hist} title={hist ? `History — ${hist.task.title}` : ''} onClose={() => setHist(null)}>{hist && <TaskHistory updates={hist.updates} />}</Modal>
    </>
  );
  return { open: (task, action) => setDlg({ task, action }), showHistory, ui };
}

function Tasks({ d, uc, act }) {
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState('open');
  const ta = useTaskActions(uc, act);
  const vName = Object.fromEntries(d.overview.villages.map(v => [v.id, v.name]));
  const vt = d.village_tasks.map(t => ({ ...t, village_name: vName[t.village_id] }))
    .filter(t => filter === 'all' || (filter === 'review' ? t.status === 'pending_review' : !['completed', 'cancelled'].includes(t.status)));
  const assigneeActions = (t) => [
    ['assigned', 'returned'].includes(t.status) && { key: 'start', label: 'Start' },
    ['assigned', 'in_progress', 'returned'].includes(t.status) && { key: 'progress', label: 'Record progress' },
    ['assigned', 'in_progress', 'returned'].includes(t.status) && { key: 'submit', label: 'Submit for review', tone: 'primary' },
  ].filter(Boolean);
  const reviewerActions = (t) => [
    t.status === 'pending_review' && { key: 'approve', label: 'Approve', tone: 'primary' },
    t.status === 'pending_review' && { key: 'return', label: 'Return for revision' },
    !['completed', 'cancelled'].includes(t.status) && { key: 'cancel', label: 'Cancel', tone: 'danger' },
    ['completed', 'cancelled'].includes(t.status) && { key: 'reopen', label: 'Reopen' },
  ].filter(Boolean);
  return (
    <div className="space-y-5">
      <Panel title="Tasks from the TNR administration">
        {d.my_tasks.length ? <ul className="space-y-3">{d.my_tasks.map(t => <TaskCard key={t.id} task={t} actions={assigneeActions(t)} onAction={ta.open} onHistory={ta.showHistory} />)}</ul> : <Empty>No tasks from the administration.</Empty>}
      </Panel>
      <Panel title="Village tasks" action={<button type="button" className={btnPrimary} onClick={() => setCreating(true)}>Assign village task</button>}>
        <div className="mb-3 flex gap-2">{[['open', 'Open'], ['review', 'Awaiting my review'], ['all', 'All']].map(([k, l]) => <button key={k} type="button" onClick={() => setFilter(k)} className={filter === k ? btnPrimary : btnSoft}>{l}</button>)}</div>
        {vt.length ? <ul className="space-y-3">{vt.map(t => <TaskCard key={t.id} task={t} showVillage actions={reviewerActions(t)} onAction={ta.open} onHistory={ta.showHistory} />)}</ul> : <Empty>No village tasks here.</Empty>}
      </Panel>
      <Modal open={creating} wide title="Assign a village task" onClose={() => setCreating(false)}>
        <TaskForm targetLabel="Village (its active VFP receives the task)"
          targets={d.overview.villages.map(v => ({ value: v.id, label: v.vfp ? `${v.name} — ${v.vfp.full_name}` : `${v.name} — no active VFP`, disabled: !v.vfp }))}
          onCancel={() => setCreating(false)}
          onSubmit={async (f) => { const okd = await act(() => mPost('/api/member/uc-office/tasks', { uc, village_id: f.target, ...f })); if (okd) setCreating(false); }} />
      </Modal>
      {ta.ui}
    </div>
  );
}

function ActivityForm({ villages, onSubmit }) {
  const [f, setF] = useState({ kind: 'meeting', title: '', activity_date: new Date().toISOString().slice(0, 10), attendance: '', notes: '', village_id: '' });
  const set = (k) => (e) => setF(s => ({ ...s, [k]: e.target.value }));
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); if (await onSubmit(f)) setF(s => ({ ...s, title: '', notes: '', attendance: '' })); }}>
      <Field label="Type">{(id) => <select id={id} className={input} value={f.kind} onChange={set('kind')}>{ACTIVITY_KINDS.map(a => <option key={a.key} value={a.key}>{a.label}</option>)}</select>}</Field>
      {villages && <Field label="Village (optional)">{(id) => <select id={id} className={input} value={f.village_id} onChange={set('village_id')}><option value="">Whole UC</option>{villages.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select>}</Field>}
      <Field label="Title">{(id) => <input id={id} className={input} value={f.title} onChange={set('title')} required maxLength={160} />}</Field>
      <Field label="Date">{(id) => <input id={id} type="date" className={input} value={f.activity_date} onChange={set('activity_date')} required />}</Field>
      <Field label="Attendance (optional)">{(id) => <input id={id} type="number" min="0" className={input} value={f.attendance} onChange={set('attendance')} />}</Field>
      <Field label="Notes">{(id) => <textarea id={id} rows={2} className={input} value={f.notes} onChange={set('notes')} maxLength={3000} />}</Field>
      <div className="sm:col-span-2 flex justify-end"><button type="submit" className={btnPrimary}>Record activity</button></div>
    </form>
  );
}

function Activities({ d, uc, act }) {
  const [list, setList] = useState(null);
  const load = useCallback(() => mGet(`/api/member/uc-office/activities?uc=${uc}`).then(r => setList(r?.activities || [])), [uc]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-5">
      <Panel title="Record an activity">
        <ActivityForm villages={d.overview.villages} onSubmit={async (f) => { const okd = await act(() => mPost('/api/member/uc-office/activities', { uc, ...f })); if (okd) load(); return okd; }} />
        <p className="mt-3 text-[12.5px]" style={{ color: C.muted }}>Online meetings are scheduled in TNR Virtual Hall — see <a href="/member/meetings" className="font-bold underline">My Meetings</a>.</p>
      </Panel>
      <Panel title="Activities in the UC">
        {!list ? <Skeleton className="h-24" /> : list.length ? (
          <ul className="divide-y divide-[#EEF2EF]">{list.map(a => <li key={a.id} className="py-2.5 text-[13.5px]"><div className="flex flex-wrap justify-between gap-2"><span><Pill>{activityLabel(a.kind)}</Pill> <strong className="ml-1">{a.title}</strong></span><span style={{ color: C.muted }}>{fmtDate(a.activity_date)} · {a.village || 'Whole UC'} · {a.recorder}{a.attendance != null ? ` · ${a.attendance} attended` : ''}</span></div>{a.notes && <p className="mt-1 text-gray-600">{a.notes}</p>}</li>)}</ul>
        ) : <Empty>No activities recorded yet.</Empty>}
      </Panel>
    </div>
  );
}

function Issues({ d, uc, act }) {
  const [list, setList] = useState(null);
  const [form, setForm] = useState(false);
  const [f, setF] = useState({ category: ISSUE_CATEGORIES[0], title: '', description: '', village_id: '', evidence_url: '' });
  const load = useCallback(() => mGet(`/api/member/uc-office/issues?uc=${uc}`).then(r => setList(r?.issues || [])), [uc]);
  useEffect(() => { load(); }, [load]);
  const [askUi, ask] = useAsk();
  const update = async (i, status) => {
    const note = status === 'forwarded' || status === 'resolved' || status === 'closed'
      ? await ask(status === 'forwarded' ? `Forward "${i.title}" to the CEC` : status === 'resolved' ? 'How was it resolved?' : 'Why is it being closed?', { required: status !== 'forwarded' })
      : '';
    if (note === null) return;
    if (await act(() => mPatch('/api/member/uc-office/issues', { uc, id: i.id, status, note }))) load();
  };
  return (
    <div className="space-y-5">
      <Panel title="Community issues" action={<button type="button" className={btnPrimary} onClick={() => setForm(true)}>Record a UC issue</button>}>
        <p className="mb-3 text-[12.5px]" style={{ color: C.muted }}>Reported by Village Focal Persons. Review them, resolve locally, or forward to the CEC. Nothing here is published.</p>
        {!list ? <Skeleton className="h-24" /> : list.length ? (
          <ul className="space-y-3">{list.map(i => (
            <li key={i.id} className="rounded-2xl border border-[#E4E9E6] p-4">
              <div className="flex flex-wrap items-center gap-2"><Pill tone="#B45309">{i.category}</Pill><Pill tone={i.status === 'resolved' ? '#15803D' : i.status === 'forwarded' ? '#7C3AED' : '#2563EB'}>{ISSUE_STATUS[i.status]}</Pill><span className="text-[12px]" style={{ color: C.muted }}>{i.village || 'Whole UC'} · {i.reporter} · {fmtDate(i.created_at)}</span></div>
              <h3 className="mt-1.5 font-black" style={{ color: C.deep }}>{i.title}</h3>
              <p className="mt-1 whitespace-pre-line text-[13.5px] text-gray-700">{i.description}</p>
              {i.evidence_url && <a href={i.evidence_url} target="_blank" rel="noopener noreferrer" className="text-[12.5px] font-bold text-[#0B6B4F] hover:underline">Supporting document ↗</a>}
              {i.admin_note && <p className="mt-2 rounded-lg bg-[#F5F8F6] p-2 text-[12.5px]"><strong>CEC:</strong> {i.admin_note}</p>}
              {!['resolved', 'closed'].includes(i.status) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {i.status === 'submitted' && <button type="button" className={btnSoft} onClick={() => update(i, 'under_review')}>Mark under review</button>}
                  {i.status !== 'forwarded' && <button type="button" className={btnSoft} onClick={() => update(i, 'forwarded')}>Forward to CEC</button>}
                  <button type="button" className={btnPrimary} onClick={() => update(i, 'resolved')}>Resolved</button>
                  <button type="button" className={btnDanger} onClick={() => update(i, 'closed')}>Close</button>
                </div>
              )}
            </li>
          ))}</ul>
        ) : <Empty>No issues reported.</Empty>}
      </Panel>
      {askUi}
      <Modal open={form} title="Record a UC issue" onClose={() => setForm(false)}>
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act(() => mPost('/api/member/uc-office/issues', { uc, ...f }))) { setForm(false); load(); } }}>
          <Field label="Category">{(id) => <select id={id} className={input} value={f.category} onChange={e => setF(s => ({ ...s, category: e.target.value }))}>{ISSUE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>}</Field>
          <Field label="Village (optional)">{(id) => <select id={id} className={input} value={f.village_id} onChange={e => setF(s => ({ ...s, village_id: e.target.value }))}><option value="">Whole UC</option>{d.overview.villages.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select>}</Field>
          <Field label="Title">{(id) => <input id={id} className={input} value={f.title} onChange={e => setF(s => ({ ...s, title: e.target.value }))} required />}</Field>
          <Field label="Description">{(id) => <textarea id={id} rows={4} className={input} value={f.description} onChange={e => setF(s => ({ ...s, description: e.target.value }))} required />}</Field>
          <Field label="Supporting document link (optional)">{(id) => <input id={id} className={input} value={f.evidence_url} onChange={e => setF(s => ({ ...s, evidence_url: e.target.value }))} placeholder="https://" />}</Field>
          <div className="flex justify-end"><button type="submit" className={btnPrimary}>Save</button></div>
        </form>
      </Modal>
    </div>
  );
}

function Announcements({ d, uc, act }) {
  const [f, setF] = useState({ audience: 'vfps', title: '', body: '' });
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="New announcement">
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act(() => mPost('/api/member/uc-office/announcements', { uc, ...f }))) setF({ audience: f.audience, title: '', body: '' }); }}>
          <Field label="Send to">{(id) => <select id={id} className={input} value={f.audience} onChange={e => setF(s => ({ ...s, audience: e.target.value }))}><option value="vfps">Village Focal Persons of the UC</option><option value="members">All approved members of the UC</option></select>}</Field>
          <Field label="Title">{(id) => <input id={id} className={input} value={f.title} onChange={e => setF(s => ({ ...s, title: e.target.value }))} required maxLength={160} />}</Field>
          <Field label="Message">{(id) => <textarea id={id} rows={4} className={input} value={f.body} onChange={e => setF(s => ({ ...s, body: e.target.value }))} required maxLength={2000} />}</Field>
          <div className="flex justify-end"><button type="submit" className={btnPrimary}><Megaphone size={14} aria-hidden="true" />Send</button></div>
        </form>
      </Panel>
      <Panel title="Sent">
        {d.announcements.length ? <ul className="space-y-3">{d.announcements.map(a => <li key={a.id} className="rounded-xl bg-[#F5F8F6] p-3"><div className="text-[12px]" style={{ color: C.muted }}>{fmtDate(a.created_at)} · {a.audience === 'vfps' ? 'VFPs' : 'All members'}</div><div className="font-bold" style={{ color: C.deep }}>{a.title}</div><p className="text-[13px] text-gray-700">{a.body}</p></li>)}</ul> : <Empty>Nothing sent yet.</Empty>}
      </Panel>
    </div>
  );
}

function ReportView({ r }) {
  const sections = r.kind === 'uc' ? UC_REPORT_SECTIONS : VILLAGE_REPORT_SECTIONS;
  return <dl className="space-y-2 text-[13.5px]">{sections.filter(([k]) => r.content?.[k]).map(([k, l]) => <div key={k}><dt className="font-bold" style={{ color: C.deep }}>{l}</dt><dd className="whitespace-pre-line text-gray-700">{r.content[k]}</dd></div>)}</dl>;
}

function Reports({ d, uc, act }) {
  const [list, setList] = useState(null);
  const [view, setView] = useState(null);
  const [period, setPeriod] = useState(currentPeriod());
  const [content, setContent] = useState({});
  const load = useCallback(() => mGet(`/api/member/uc-office/reports?uc=${uc}`).then(r => setList(r?.reports || [])), [uc]);
  useEffect(() => { load(); }, [load]);
  const months = useMemo(() => { const out = []; const now = new Date(); for (let i = 0; i < 6; i++) { const x = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); out.push(x.toISOString().slice(0, 7)); } return out; }, []);
  const village = (list || []).filter(r => r.kind === 'village');
  const mine = (list || []).filter(r => r.kind === 'uc');
  const [askUi, ask] = useAsk();
  const review = async (r, action) => {
    const note = action === 'return' ? await ask('Return for changes', { required: true, label: 'What needs to change?' }) : '';
    if (note === null) return;
    if (await act(() => mPatch('/api/member/uc-office/reports', { uc, id: r.id, action, note }))) { setView(null); load(); }
  };
  const exportCsv = () => downloadCsv(`uc-reports-${d.council.name}.csv`, toCsv(list || [], [
    ['kind', 'Type'], ['period', 'Month'], ['village', 'Village'], ['author', 'Author'], ['status', 'Status'], ['submitted_at', 'Submitted'],
    ...UC_REPORT_SECTIONS.map(([k, l]) => [(r) => r.content?.[k] || '', l]), ...VILLAGE_REPORT_SECTIONS.map(([k, l]) => [(r) => r.content?.[k] || '', `Village: ${l}`]),
  ]));
  return (
    <div className="space-y-5">
      <Panel title="Village reports to review" action={<button type="button" className={btnSoft} onClick={exportCsv}><Download size={14} aria-hidden="true" />Export CSV</button>}>
        {!list ? <Skeleton className="h-20" /> : village.length ? <ul className="divide-y divide-[#EEF2EF]">{village.map(r => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]"><span><strong>{r.village}</strong> · {periodLabel(r.period)} · {r.author}</span><span className="flex items-center gap-2"><Pill tone={r.status === 'accepted' ? '#15803D' : r.status === 'returned' ? '#C2410C' : '#B45309'}>{REPORT_STATUS[r.status]}</Pill><button type="button" className={btnSoft} onClick={() => setView(r)}>Open</button></span></li>)}</ul> : <Empty>No village reports yet.</Empty>}
      </Panel>
      <Panel title="Monthly UC report">
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Month">{(id) => <select id={id} className={input} value={period} onChange={e => setPeriod(e.target.value)}>{months.map(m => <option key={m} value={m}>{periodLabel(m)}</option>)}</select>}</Field>
            <button type="button" className={btnSoft} onClick={async () => { const r = await mGet(`/api/member/uc-office/reports?uc=${uc}&draft=${period}`); if (r?.draft) setContent(c => ({ ...r.draft, ...Object.fromEntries(Object.entries(c).filter(([, v]) => v)) })); }}>Fill figures from records</button>
          </div>
          {UC_REPORT_SECTIONS.map(([k, l]) => <Field key={k} label={l}>{(id) => <textarea id={id} rows={k === 'villages' ? 4 : 2} className={input} value={content[k] || ''} onChange={e => setContent(c => ({ ...c, [k]: e.target.value }))} maxLength={4000} />}</Field>)}
          <div className="flex justify-end"><button type="button" className={btnPrimary} onClick={async () => { if (await act(() => mPost('/api/member/uc-office/reports', { uc, period, content }))) { setContent({}); load(); } }}>Submit to TNR administration</button></div>
        </div>
      </Panel>
      <Panel title="My UC reports">{mine.length ? <ul className="divide-y divide-[#EEF2EF]">{mine.map(r => <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2.5 text-[13.5px]"><span><strong>{periodLabel(r.period)}</strong> · {r.author}</span><span className="flex items-center gap-2"><Pill tone={r.status === 'accepted' ? '#15803D' : r.status === 'returned' ? '#C2410C' : '#B45309'}>{REPORT_STATUS[r.status]}</Pill><button type="button" className={btnSoft} onClick={() => setView(r)}>Open</button></span></li>)}</ul> : <Empty>No UC reports yet.</Empty>}</Panel>
      {askUi}
      <Modal open={!!view} wide title={view ? `${view.kind === 'uc' ? 'UC' : view.village} report — ${periodLabel(view.period)}` : ''} onClose={() => setView(null)}>
        {view && (
          <div className="space-y-4">
            <ReportView r={view} />
            {view.review_note && <p className="rounded-lg bg-[#F5F8F6] p-3 text-[13px]"><strong>Review note:</strong> {view.review_note}</p>}
            {view.kind === 'village' && view.status === 'submitted' && (
              <div className="flex justify-end gap-2"><button type="button" className={btnSoft} onClick={() => review(view, 'return')}>Return for changes</button><button type="button" className={btnPrimary} onClick={() => review(view, 'accept')}>Accept</button></div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
