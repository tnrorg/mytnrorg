import { ok, fail, readJson } from '@/lib/api';
import { notifyMembers } from '@/lib/notify';
import { requireVfp, applyTaskAction, taskUpdates, coordinatorIds } from '@/lib/ucOfficeServer';
import { cleanTaskUpdate } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* The VFP works on tasks assigned to them: start, record progress, submit
   for the coordinator's review. A VFP cannot approve, cancel or assign. */
async function myTask(sb, id, memberId, villageId) {
  const { data: t } = await sb.from('uc_tasks').select('*').eq('id', id || '').eq('village_id', villageId).eq('level', 'village').maybeSingle();
  if (!t) return null;
  const { data: a } = await sb.from('uc_task_assignees').select('member_id').eq('task_id', t.id).eq('member_id', memberId).maybeSingle();
  return a ? t : null;
}

export async function GET(req) {
  const g = await requireVfp(req); if (g.res) return g.res;
  const t = await myTask(g.sb, new URL(req.url).searchParams.get('id'), g.member.id, g.office.village_id);
  if (!t) return fail('NOT_FOUND', 404, { message: 'Task not found.' });
  return ok({ updates: await taskUpdates(g.sb, t.id) });
}

export async function PATCH(req) {
  const g = await requireVfp(req); if (g.res) return g.res;
  const b = await readJson(req);
  if (!['start', 'progress', 'submit'].includes(b.action)) return fail('FORBIDDEN', 403, { message: 'Your UC Coordinator reviews and closes village tasks.' });
  const task = await myTask(g.sb, b.id, g.member.id, g.office.village_id);
  if (!task) return fail('NOT_FOUND', 404, { message: 'Task not found.' });
  const { row, errors } = cleanTaskUpdate(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { message: Object.values(errors)[0] });
  const r = await applyTaskAction(g.sb, task, { as: 'assignee', action: b.action, ...row, actorMember: g.member.id });
  if (r.error) return fail('INVALID', 409, { message: r.error });
  if (b.action === 'submit') {
    await notifyMembers(await coordinatorIds(g.sb, task.union_council_id), { actorId: g.member.id, category: 'uc_office',
      title: `Task submitted for review: ${task.title}`, body: `${g.office.village_name} — ${g.member.full_name}`, link: '/member/uc-office?tab=tasks' });
  }
  return ok({ status: r.status, message: b.action === 'submit' ? 'Submitted to your UC Coordinator for review.' : 'Task updated.' });
}
