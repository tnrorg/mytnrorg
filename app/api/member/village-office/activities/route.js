import { ok, fail, readJson } from '@/lib/api';
import { requireVfp } from '@/lib/ucOfficeServer';
import { cleanActivity, APPROVED_STATUSES } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* A VFP records an activity in their village — a meeting held, an awareness
   drive, or a follow-up with one member (who must be a member of THIS village). */
export async function POST(req) {
  const g = await requireVfp(req); if (g.res) return g.res;
  const b = await readJson(req);
  const { row, errors } = cleanActivity(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  let memberId = null;
  if (b.member_id) {
    const { data: m } = await g.sb.from('membership_members').select('id, village_id, status').eq('id', b.member_id).is('deleted_at', null).maybeSingle();
    if (!m || m.village_id !== g.office.village_id || !APPROVED_STATUSES.includes(m.status))
      return fail('FORBIDDEN', 403, { message: 'Follow-ups are recorded only for members of your village.' });
    memberId = m.id;
  }
  const { error } = await g.sb.from('uc_activities').insert({ ...row, member_id: memberId, union_council_id: g.office.union_council_id, village_id: g.office.village_id, recorded_by: g.member.id });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save the activity.' });
  return ok({ message: 'Recorded.' });
}
