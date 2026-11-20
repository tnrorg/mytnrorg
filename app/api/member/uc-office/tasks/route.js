import { ok, fail, readJson } from '@/lib/api';
import { notifyMember, notifyMembers } from '@/lib/notify';
import { requireUcCoordinator, villageInUc, createTask, applyTaskAction, taskUpdates } from '@/lib/ucOfficeServer';
import { cleanTask, cleanTaskUpdate } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Coordinator tasks.
 *   GET ?id=        the update history of a task in the caller's council.
 *   POST            assign a village task to that village's ACTIVE VFP.
 *   PATCH           { id, action, note, evidence_url }
 *                   - on a UC task assigned to the caller: start | progress | submit
 *                   - on a village task in the caller's council: approve | return | cancel | reopen
 * A coordinator cannot reach another council's tasks or VFPs: every lookup is
 * bounded by the council of their own appointment. */

async function taskInUc(sb, id, ucId) {
  const { data } = await sb.from('uc_tasks').select('*').eq('id', id || '').eq('union_council_id', ucId).maybeSingle();
  return data;
}

export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const g = await requireUcCoordinator(req, p.get('uc')); if (g.res) return g.res;
  const t = await taskInUc(g.sb, p.get('id'), g.office.union_council_id);
  if (!t) return fail('NOT_FOUND', 404, { message: 'Task not found.' });
  return ok({ updates: await taskUpdates(g.sb, t.id) });
}

export async function POST(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { sb, office, member } = g;
  const village = await villageInUc(sb, office.union_council_id, b.village_id);
  if (!village) return fail('FORBIDDEN', 403, { message: 'That village is not in your Union Council.' });
  const { data: vfp } = await sb.from('vfp_appointments').select('member_id').eq('village_id', village.id).eq('status', 'active').maybeSingle();
  if (!vfp) return fail('NO_VFP', 400, { message: `${village.name} has no active Village Focal Person to assign a task to.` });
  const { row, errors } = cleanTask(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  const r = await createTask(sb, { row, level: 'village', ucId: office.union_council_id, villageId: village.id, assigneeIds: [vfp.member_id], actorMember: member.id });
  if (r.error) return fail('SAVE_FAILED', 500, { message: r.error });
  await notifyMember({ memberId: vfp.member_id, actorId: member.id, category: 'uc_office', title: `New village task: ${row.title}`, body: `Due ${row.due_date}.`, link: '/member/village-office?tab=tasks' });
  return ok({ id: r.task.id, message: `Task assigned to the VFP of ${village.name}.` });
}

export async function PATCH(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { sb, office, member } = g;
  const task = await taskInUc(sb, b.id, office.union_council_id);
  if (!task) return fail('NOT_FOUND', 404, { message: 'Task not found.' });
  const { row, errors } = cleanTaskUpdate(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { message: Object.values(errors)[0] });

  let as;
  if (task.level === 'uc') {
    const { data: mine } = await sb.from('uc_task_assignees').select('member_id').eq('task_id', task.id).eq('member_id', member.id).maybeSingle();
    if (!mine) return fail('FORBIDDEN', 403, { message: 'This task is not assigned to you.' });
    if (!['start', 'progress', 'submit'].includes(b.action)) return fail('FORBIDDEN', 403, { message: 'UC tasks are reviewed by the TNR administration.' });
    as = 'assignee';
  } else {
    if (!['approve', 'return', 'cancel', 'reopen'].includes(b.action)) return fail('INVALID', 400, { message: 'Unknown action.' });
    as = 'reviewer';
  }
  const r = await applyTaskAction(sb, task, { as, action: b.action, ...row, actorMember: member.id });
  if (r.error) return fail('INVALID', 409, { message: r.error });

  if (as === 'reviewer') {
    const { data: as2 } = await sb.from('uc_task_assignees').select('member_id').eq('task_id', task.id);
    const verb = { approve: 'approved as completed', return: 'returned for revision', cancel: 'cancelled', reopen: 'reopened' }[b.action];
    await notifyMembers((as2 || []).map(a => a.member_id), { actorId: member.id, category: 'uc_office', title: `Task ${verb}: ${task.title}`, body: row.note || null, link: '/member/village-office?tab=tasks' });
  }
  return ok({ status: r.status, message: b.action === 'submit' ? 'Submitted for review by the TNR administration.' : 'Task updated.' });
}
