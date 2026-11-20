import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { notifyMembers } from '@/lib/notify';
import { cleanTask, cleanTaskUpdate } from '@/lib/ucOffice';
import { createTask, applyTaskAction, taskUpdates, coordinatorIds } from '@/lib/ucOfficeServer';

export const dynamic = 'force-dynamic';

/* Admin / authorised CEC tasks for UC Coordinators, and review of them.
 *   GET ?id=   a task's update history.
 *   POST       create a UC task for one coordinator, or the whole UC team.
 *   PATCH      { id, action: approve|return|cancel|reopen, note } — reviewer. */

export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return fail('INVALID', 400, { message: 'Missing task.' });
  return ok({ updates: await taskUpdates(supabaseAdmin(), id) });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const { row, errors } = cleanTask(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  const { data: uc } = await sb.from('membership_union_councils').select('id, name').eq('id', b.union_council_id || '').maybeSingle();
  if (!uc) return fail('INVALID', 400, { message: 'Choose a Union Council.' });

  // Assignees must be ACTIVE coordinators of that council — checked here, not trusted.
  const team = await coordinatorIds(sb, uc.id);
  const wanted = b.assign_to === 'team' ? team : [String(b.member_id || '')];
  const assignees = wanted.filter(id => team.includes(id));
  if (!assignees.length) return fail('INVALID', 400, { message: b.assign_to === 'team' ? 'This Union Council has no active coordinators yet.' : 'Choose an active coordinator of this Union Council.' });

  const r = await createTask(sb, { row, level: 'uc', ucId: uc.id, assigneeIds: assignees, team: b.assign_to === 'team', actorAdmin: admin?.username || 'admin' });
  if (r.error) return fail('SAVE_FAILED', 500, { message: r.error });
  await notifyMembers(assignees, { category: 'uc_office', title: `New task: ${row.title}`, body: `Due ${row.due_date}.`, link: '/member/uc-office?tab=tasks' });
  await logAudit({ action: 'UC_TASK_CREATED', actor: admin?.username || 'admin', details: `${uc.name}: ${row.title}`.slice(0, 200), ip: clientIp(req) });
  return ok({ id: r.task.id, message: 'Task assigned.' });
}

export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const { data: task } = await sb.from('uc_tasks').select('*').eq('id', b.id || '').maybeSingle();
  if (!task) return fail('NOT_FOUND', 404, { message: 'Task not found.' });
  if (!['approve', 'return', 'cancel', 'reopen'].includes(b.action)) return fail('INVALID', 400, { message: 'Unknown action.' });
  const { row, errors } = cleanTaskUpdate(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { message: Object.values(errors)[0] });
  const r = await applyTaskAction(sb, task, { as: 'reviewer', action: b.action, ...row, actorAdmin: admin?.username || 'admin' });
  if (r.error) return fail('INVALID', 409, { message: r.error });
  const { data: as } = await sb.from('uc_task_assignees').select('member_id').eq('task_id', task.id);
  const verb = { approve: 'approved as completed', return: 'returned for revision', cancel: 'cancelled', reopen: 'reopened' }[b.action];
  await notifyMembers((as || []).map(a => a.member_id), { category: 'uc_office', title: `Task ${verb}: ${task.title}`, body: row.note || null,
    link: task.level === 'uc' ? '/member/uc-office?tab=tasks' : '/member/village-office?tab=tasks' });
  await logAudit({ action: `UC_TASK_${b.action.toUpperCase()}`, actor: admin?.username || 'admin', details: task.title.slice(0, 200), ip: clientIp(req) });
  return ok({ status: r.status, message: `Task ${verb}.` });
}
