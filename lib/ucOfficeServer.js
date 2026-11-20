import 'server-only';
import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { fail } from '@/lib/api';
import { areaKey } from '@/lib/membership/areaName';
import {
  APPROVED_STATUSES, PENDING_APPLICATION_STATUSES, seatStatus, taskMetrics, effectiveTaskStatus, nextStatus,
} from './ucOffice';

/* ── UC Office — SERVER ONLY ─────────────────────────────────────────────────
 *
 * Every /api/member/uc-office and /api/member/village-office route starts with
 * requireUcCoordinator or requireVfp. Each re-establishes, from the database
 * and on every request:
 *   1. who the caller is   — requireMember (signed token, live row, active status);
 *   2. what they hold      — an ACTIVE coordinator assignment / VFP appointment,
 *                            read now, never from the token or the browser;
 *   3. where they may look — the council / village of that row.
 * So revoking an appointment takes effect on the very next click, and a
 * coordinator who edits a URL to another council's ID gets 403.
 */

export const SCHEMA_HINT = 'Administrator: run supabase/migration_uc_office.sql in Supabase.';
export const missing = (e) => /does not exist|schema cache|relation .* not found|column .* does not exist/i.test(e?.message || '');

/* The member columns a coordinator or VFP directory may show. Email, mobile,
   date of birth, address, CNIC and password fields are never selected. */
export const DIRECTORY_COLS =
  'id, membership_id, full_name, photo_url, photo_public, gender, education_level, field_of_study, ' +
  'profession, profession_other, current_position, organization_name, status, approved_at, created_at, ' +
  'village, union_council, union_council_id, village_id';

const todayIso = () => new Date().toISOString().slice(0, 10);

/** Every office the member holds right now. Used by the portal nav and the guards. */
export async function loadOffices(sb, memberId) {
  const out = { uc: [], vfp: null };
  const [a, v] = await Promise.all([
    sb.from('uc_coordinator_assignments').select('id, union_council_id, designation, expires_on')
      .eq('member_id', memberId).eq('status', 'active'),
    sb.from('vfp_appointments').select('id, union_council_id, village_id, appointed_at')
      .eq('member_id', memberId).eq('status', 'active').maybeSingle(),
  ]);
  if (a.error && missing(a.error)) return { ...out, needsMigration: true };
  const live = (a.data || []).filter(r => !r.expires_on || String(r.expires_on) >= todayIso());
  const ucIds = [...new Set([...live.map(r => r.union_council_id), v.data?.union_council_id].filter(Boolean))];
  let ucs = {}, village = null;
  if (ucIds.length) {
    const { data } = await sb.from('membership_union_councils').select('id, name').in('id', ucIds);
    ucs = Object.fromEntries((data || []).map(u => [u.id, u.name]));
  }
  if (v.data) {
    const { data } = await sb.from('membership_villages').select('id, name').eq('id', v.data.village_id).maybeSingle();
    village = data;
  }
  out.uc = live.map(r => ({ assignment_id: r.id, union_council_id: r.union_council_id, name: ucs[r.union_council_id] || 'Union Council', designation: r.designation }));
  if (v.data && village) out.vfp = {
    appointment_id: v.data.id, village_id: v.data.village_id, village_name: village.name,
    union_council_id: v.data.union_council_id, uc_name: ucs[v.data.union_council_id] || '', appointed_at: v.data.appointed_at,
  };
  return out;
}

/** Guard for the coordinator's UC Office. `ucId` is what the request asked for. */
export async function requireUcCoordinator(req, ucId) {
  const { member, res } = await requireMember(req);
  if (res) return { res };
  const sb = supabaseAdmin();
  const offices = await loadOffices(sb, member.id).catch(e => ({ error: e }));
  if (offices.needsMigration) return { res: fail('SCHEMA_OUT_OF_DATE', 500, { message: 'The UC Office is not set up yet.', hint: SCHEMA_HINT }) };
  if (!offices.uc?.length) return { res: fail('NOT_APPOINTED', 403, {
    message: 'The UC Office opens once the TNR administration appoints you as a UC Coordinator.' }) };
  const want = String(ucId || '').trim() || offices.uc[0].union_council_id;
  const office = offices.uc.find(o => o.union_council_id === want);
  // Same answer for "no such council" and "not yours".
  if (!office) return { res: fail('FORBIDDEN', 403, { message: 'You are not appointed to that Union Council.' }) };
  return { member, sb, office, offices };
}

/** Guard for the VFP's Village Office. */
export async function requireVfp(req) {
  const { member, res } = await requireMember(req);
  if (res) return { res };
  const sb = supabaseAdmin();
  const offices = await loadOffices(sb, member.id).catch(() => ({}));
  if (offices.needsMigration) return { res: fail('SCHEMA_OUT_OF_DATE', 500, { message: 'The Village Office is not set up yet.', hint: SCHEMA_HINT }) };
  if (!offices.vfp) return { res: fail('NOT_APPOINTED', 403, {
    message: 'The Village Office opens once your appointment as Village Focal Person is approved.' }) };
  return { member, sb, office: offices.vfp, offices };
}

/** The village, only if it belongs to the council — else null. */
export async function villageInUc(sb, ucId, villageId) {
  if (!villageId) return null;
  const { data } = await sb.from('membership_villages').select('id, name, union_council_id, active')
    .eq('id', villageId).maybeSingle();
  return data && data.union_council_id === ucId ? data : null;
}

/** Approved members of a council (optionally one village), directory columns only. */
export async function membersOf(sb, { ucId, villageId }) {
  let q = sb.from('membership_members').select(DIRECTORY_COLS).is('deleted_at', null).in('status', APPROVED_STATUSES);
  q = villageId ? q.eq('village_id', villageId) : q.eq('union_council_id', ucId);
  const { data, error } = await q.order('full_name').limit(5000);
  if (error) throw error;
  return (data || []).map(m => ({ ...m, photo_url: m.photo_public === false ? null : m.photo_url }));
}

/** Pending applications naming this council. Applications only store names,
    so they are matched on the normalised name. No contact details. */
export async function pendingApplications(sb, ucName, villageName) {
  const { data, error } = await sb.from('membership_applications')
    .select('id, reference_no, full_name, village, union_council, status, created_at')
    .in('status', PENDING_APPLICATION_STATUSES).order('created_at', { ascending: false }).limit(1000);
  if (error) return [];
  return (data || []).filter(a => areaKey(a.union_council) === areaKey(ucName)
    && (!villageName || areaKey(a.village) === areaKey(villageName)));
}

/** Tasks with their assignees, filtered. */
export async function loadTasks(sb, { ucId, level, villageId, assigneeId, ids } = {}) {
  let taskIds = ids;
  if (assigneeId) {
    const { data } = await sb.from('uc_task_assignees').select('task_id').eq('member_id', assigneeId);
    taskIds = (data || []).map(r => r.task_id);
    if (!taskIds.length) return [];
  }
  let q = sb.from('uc_tasks').select('*');
  if (ucId) q = q.eq('union_council_id', ucId);
  if (level) q = q.eq('level', level);
  if (villageId) q = q.eq('village_id', villageId);
  if (taskIds) q = q.in('id', taskIds);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(1000);
  if (error) throw error;
  const tasks = data || [];
  if (!tasks.length) return [];
  const { data: as } = await sb.from('uc_task_assignees').select('task_id, member_id, assignment_type').in('task_id', tasks.map(t => t.id));
  const people = await namesOf(sb, (as || []).map(a => a.member_id));
  return tasks.map(t => ({
    ...t,
    effective_status: effectiveTaskStatus(t),
    assignees: (as || []).filter(a => a.task_id === t.id).map(a => ({ member_id: a.member_id, type: a.assignment_type, name: people[a.member_id]?.full_name || '—' })),
  }));
}

export async function taskUpdates(sb, taskId) {
  const { data } = await sb.from('uc_task_updates').select('*').eq('task_id', taskId).order('created_at');
  const people = await namesOf(sb, (data || []).map(u => u.actor_member).filter(Boolean));
  return (data || []).map(u => ({ ...u, actor_name: u.actor_admin ? `${u.actor_admin} (Admin)` : people[u.actor_member]?.full_name || '—' }));
}

/** { id → { full_name, membership_id } } for display. */
export async function namesOf(sb, ids) {
  const list = [...new Set((ids || []).filter(Boolean))];
  if (!list.length) return {};
  const { data } = await sb.from('membership_members').select('id, full_name, membership_id, photo_url, photo_public').in('id', list);
  return Object.fromEntries((data || []).map(m => [m.id, { ...m, photo_url: m.photo_public === false ? null : m.photo_url }]));
}

/** Coordinators of a council (active), with names. */
export async function coordinatorsOf(sb, ucId, { all = false } = {}) {
  let q = sb.from('uc_coordinator_assignments').select('*').eq('union_council_id', ucId);
  if (!all) q = q.eq('status', 'active');
  const { data } = await q.order('created_at', { ascending: false });
  const people = await namesOf(sb, (data || []).map(r => r.member_id));
  return (data || []).map(r => ({ ...r, member: people[r.member_id] || null,
    expired: r.status === 'active' && r.expires_on && String(r.expires_on) < todayIso() }));
}

/* ── The village table every dashboard shows ─────────────────────────────── */
export async function villagesOf(sb, ucId) {
  const [{ data: villages }, { data: members }, { data: apps }, { data: noms }, { data: tasks }, { data: acts }] = await Promise.all([
    sb.from('membership_villages').select('id, name, active, sort_order').eq('union_council_id', ucId).order('sort_order').order('name'),
    sb.from('membership_members').select('village_id, status, approved_at, created_at').eq('union_council_id', ucId).is('deleted_at', null),
    sb.from('vfp_appointments').select('id, member_id, village_id, status, appointed_at, ended_at').eq('union_council_id', ucId),
    sb.from('vfp_nominations').select('id, kind, member_id, village_id, status, created_at, review_note, reason, nominated_by, nominated_by_admin, replaces_appointment_id').eq('union_council_id', ucId).order('created_at', { ascending: false }),
    sb.from('uc_tasks').select('id, village_id, status, due_date, completed_at').eq('union_council_id', ucId).eq('level', 'village'),
    sb.from('uc_activities').select('id, village_id, activity_date').eq('union_council_id', ucId),
  ]);
  const people = await namesOf(sb, [...(apps || []).map(a => a.member_id), ...(noms || []).map(n => n.member_id), ...(noms || []).map(n => n.nominated_by)]);
  const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
  return (villages || []).map(v => {
    const mine = (members || []).filter(m => m.village_id === v.id);
    const approved = mine.filter(m => APPROVED_STATUSES.includes(m.status));
    const active = (apps || []).find(a => a.village_id === v.id && a.status === 'active') || null;
    const vNoms = (noms || []).filter(n => n.village_id === v.id);
    const open = vNoms.find(n => ['pending', 'clarification'].includes(n.status)) || null;
    const vTasks = (tasks || []).filter(t => t.village_id === v.id);
    return {
      id: v.id, name: v.name, active: v.active,
      approved_members: approved.length,
      recent_registrations: approved.filter(m => (m.approved_at || m.created_at) >= since30).length,
      vfp: active ? { appointment_id: active.id, member_id: active.member_id, appointed_at: active.appointed_at, ...people[active.member_id] } : null,
      open_nomination: open ? { ...open, member: people[open.member_id] || null, nominator: people[open.nominated_by]?.full_name || open.nominated_by_admin || null } : null,
      seat: seatStatus({ active, open, last: vNoms[0] }),
      tasks: { ...taskMetrics(vTasks) },
      activities: (acts || []).filter(a => a.village_id === v.id).length,
    };
  });
}

/* ── Overview numbers for one council (Admin and Coordinator) ───────────── */
export async function ucOverview(sb, uc) {
  const [villages, coordinators, ucTasks, villageTasks, issues, reports, pending, members] = await Promise.all([
    villagesOf(sb, uc.id),
    coordinatorsOf(sb, uc.id),
    sb.from('uc_tasks').select('id, status, due_date, completed_at, created_at').eq('union_council_id', uc.id).eq('level', 'uc').then(r => r.data || []),
    sb.from('uc_tasks').select('id, status, due_date, completed_at, created_at').eq('union_council_id', uc.id).eq('level', 'village').then(r => r.data || []),
    sb.from('uc_issues').select('id, status').eq('union_council_id', uc.id).then(r => r.data || []),
    sb.from('uc_reports').select('id, kind, status, period').eq('union_council_id', uc.id).then(r => r.data || []),
    pendingApplications(sb, uc.name),
    sb.from('membership_members').select('id, status, approved_at, created_at').eq('union_council_id', uc.id).is('deleted_at', null).then(r => r.data || []),
  ]);
  const approved = members.filter(m => APPROVED_STATUSES.includes(m.status));
  const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
  return {
    uc,
    kpis: {
      approved_members: approved.length,
      new_registrations_30d: approved.filter(m => (m.approved_at || m.created_at) >= since30).length,
      pending_applications: pending.length,
      villages: villages.length,
      active_coordinators: coordinators.filter(c => !c.expired).length,
      active_vfps: villages.filter(v => v.vfp).length,
      vacant_vfps: villages.filter(v => !v.vfp).length,
      pending_nominations: villages.filter(v => v.open_nomination).length,
      open_issues: issues.filter(i => ['submitted', 'under_review', 'forwarded'].includes(i.status)).length,
      reports_awaiting_review: reports.filter(r => r.status === 'submitted').length,
    },
    tasks: { uc: taskMetrics(ucTasks), village: taskMetrics(villageTasks) },
    villages, coordinators,
    membership_trend: monthlyTrend(approved.map(m => m.approved_at || m.created_at)),
  };
}

/** Counts per month for the last `n` months, oldest first. */
export function monthlyTrend(dates, n = 6) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    out.push({ period: key, count: dates.filter(x => String(x || '').slice(0, 7) === key).length });
  }
  return out;
}

/* ── Performance per VFP and per coordinator ────────────────────────────── */
export async function vfpPerformance(sb, ucId) {
  const [{ data: apps }, tasks, { data: reports }, { data: acts }, { data: issues }] = await Promise.all([
    sb.from('vfp_appointments').select('id, member_id, village_id, appointed_at').eq('union_council_id', ucId).eq('status', 'active'),
    loadTasks(sb, { ucId, level: 'village' }),
    sb.from('uc_reports').select('author_id, village_id, status, period').eq('union_council_id', ucId).eq('kind', 'village'),
    sb.from('uc_activities').select('recorded_by, village_id, kind').eq('union_council_id', ucId),
    sb.from('uc_issues').select('reported_by, village_id').eq('union_council_id', ucId),
  ]);
  const people = await namesOf(sb, (apps || []).map(a => a.member_id));
  const { data: vs } = await sb.from('membership_villages').select('id, name').eq('union_council_id', ucId);
  const vName = Object.fromEntries((vs || []).map(v => [v.id, v.name]));
  return (apps || []).map(a => {
    const mine = tasks.filter(t => t.assignees.some(x => x.member_id === a.member_id));
    const myActs = (acts || []).filter(x => x.recorded_by === a.member_id);
    return {
      member_id: a.member_id, name: people[a.member_id]?.full_name || '—', membership_id: people[a.member_id]?.membership_id || '',
      village_id: a.village_id, village: vName[a.village_id] || '', appointed_at: a.appointed_at,
      tasks: taskMetrics(mine),
      reports_submitted: (reports || []).filter(r => r.author_id === a.member_id).length,
      reports_accepted: (reports || []).filter(r => r.author_id === a.member_id && r.status === 'accepted').length,
      awareness_activities: myActs.filter(x => x.kind === 'awareness').length,
      follow_ups: myActs.filter(x => x.kind === 'follow_up').length,
      activities: myActs.length,
      issues_submitted: (issues || []).filter(x => x.reported_by === a.member_id).length,
    };
  });
}

export async function coordinatorPerformance(sb, ucId) {
  const [coords, tasks, { data: reports }, { data: acts }] = await Promise.all([
    coordinatorsOf(sb, ucId),
    loadTasks(sb, { ucId, level: 'uc' }),
    sb.from('uc_reports').select('author_id, status').eq('union_council_id', ucId).eq('kind', 'uc'),
    sb.from('uc_activities').select('recorded_by').eq('union_council_id', ucId),
  ]);
  return coords.map(c => ({
    member_id: c.member_id, name: c.member?.full_name || '—', designation: c.designation,
    tasks: taskMetrics(tasks.filter(t => t.assignees.some(x => x.member_id === c.member_id))),
    reports_submitted: (reports || []).filter(r => r.author_id === c.member_id).length,
    reports_accepted: (reports || []).filter(r => r.author_id === c.member_id && r.status === 'accepted').length,
    activities: (acts || []).filter(a => a.recorded_by === c.member_id).length,
  }));
}

/** Member IDs to notify for a council: its active coordinators. */
export async function coordinatorIds(sb, ucId) {
  const { data } = await sb.from('uc_coordinator_assignments').select('member_id').eq('union_council_id', ucId).eq('status', 'active');
  return (data || []).map(r => r.member_id);
}

/* ── Task workflow, shared by Admin, Coordinator and VFP routes ─────────────
 *
 * The CALLER decides `as` ('assignee' or 'reviewer') only after checking the
 * person is allowed to act in that capacity on THIS task; this function then
 * enforces the state machine (lib/ucOffice.js TRANSITIONS), records the update
 * and stamps completion. Submitted work is never "completed" until a reviewer
 * approves it. */
export async function applyTaskAction(sb, task, { as, action, note, evidence_url, actorMember = null, actorAdmin = null }) {
  const to = nextStatus(as, action, task.status);
  if (!to) return { error: `This task cannot be ${action === 'submit' ? 'submitted' : action + 'ed'} while it is "${task.status.replace('_', ' ')}".` };
  if (['return', 'cancel'].includes(action) && !String(note || '').trim()) return { error: 'Write a short note explaining why.' };
  if (action === 'submit' && !String(note || '').trim() && !evidence_url) return { error: 'Describe what was done, or add a link to the evidence.' };

  const patch = { status: to, updated_at: new Date().toISOString() };
  if (action === 'approve') { patch.completed_at = new Date().toISOString(); patch.approved_by = actorAdmin || actorMember; }
  if (action === 'reopen') { patch.completed_at = null; patch.approved_by = null; }
  /* Optimistic lock on the status we read: two reviewers clicking at once
     cannot both move it. */
  const { data: moved, error } = await sb.from('uc_tasks').update(patch).eq('id', task.id).eq('status', task.status).select('id');
  if (error) return { error: 'Could not update the task.' };
  if (!moved?.length) return { error: 'This task was changed by someone else. Reload and try again.' };
  await sb.from('uc_task_updates').insert({
    task_id: task.id, kind: action, note: String(note || '').slice(0, 3000), evidence_url: evidence_url || null,
    actor_member: actorMember, actor_admin: actorAdmin, status_after: to,
  });
  return { status: to };
}

/** Create a task and its assignees. Returns { task } or { error }. */
export async function createTask(sb, { row, level, ucId, villageId = null, assigneeIds, team = false, actorMember = null, actorAdmin = null }) {
  const { data: task, error } = await sb.from('uc_tasks').insert({
    ...row, level, union_council_id: ucId, village_id: villageId,
    created_by_admin: actorAdmin, created_by_member: actorMember,
  }).select('*').single();
  if (error || !task) return { error: 'Could not create the task.' };
  const ids = [...new Set(assigneeIds.map(String))];
  const { error: aErr } = await sb.from('uc_task_assignees').insert(ids.map(member_id => ({
    task_id: task.id, member_id, assignment_type: team ? 'team' : 'individual' })));
  if (aErr) { await sb.from('uc_tasks').delete().eq('id', task.id); return { error: 'Could not assign the task.' }; }
  return { task };
}
