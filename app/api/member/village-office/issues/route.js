import { ok, fail, readJson } from '@/lib/api';
import { notifyMembers } from '@/lib/notify';
import { requireVfp, coordinatorIds } from '@/lib/ucOfficeServer';
import { cleanIssue } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* A VFP reports a village issue to the UC Coordinator. Never published. */
export async function POST(req) {
  const g = await requireVfp(req); if (g.res) return g.res;
  const b = await readJson(req);
  const { row, errors } = cleanIssue(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  const { error } = await g.sb.from('uc_issues').insert({ ...row, union_council_id: g.office.union_council_id, village_id: g.office.village_id, reported_by: g.member.id });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not submit the issue.' });
  await notifyMembers(await coordinatorIds(g.sb, g.office.union_council_id), { actorId: g.member.id, category: 'uc_office',
    title: `New ${row.category} issue from ${g.office.village_name}`, body: row.title, link: '/member/uc-office?tab=issues' });
  return ok({ message: 'Issue sent to your UC Coordinator.' });
}
