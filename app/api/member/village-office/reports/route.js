import { ok, fail, readJson } from '@/lib/api';
import { notifyMembers } from '@/lib/notify';
import { requireVfp, coordinatorIds } from '@/lib/ucOfficeServer';
import { cleanReport, periodLabel } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* The village monthly report: one per village per month. Resubmitting is
   allowed only after the coordinator returns it. */
export async function POST(req) {
  const g = await requireVfp(req); if (g.res) return g.res;
  const b = await readJson(req);
  const { row, errors } = cleanReport('village', b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  const { sb, office, member } = g;
  const { data: ex } = await sb.from('uc_reports').select('id, status').eq('kind', 'village').eq('village_id', office.village_id).eq('period', row.period).maybeSingle();
  if (ex && ex.status !== 'returned') return fail('EXISTS', 409, { message: `The report for ${periodLabel(row.period)} has already been submitted.` });
  const rec = { ...row, author_id: member.id, status: 'submitted', submitted_at: new Date().toISOString(), review_note: null, reviewed_by: null, reviewed_at: null };
  const { error } = ex
    ? await sb.from('uc_reports').update(rec).eq('id', ex.id)
    : await sb.from('uc_reports').insert({ ...rec, kind: 'village', union_council_id: office.union_council_id, village_id: office.village_id });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not submit the report.' });
  await notifyMembers(await coordinatorIds(sb, office.union_council_id), { actorId: member.id, category: 'uc_office',
    title: `Village report submitted — ${office.village_name}, ${periodLabel(row.period)}`, link: '/member/uc-office?tab=reports' });
  return ok({ message: 'Report submitted to your UC Coordinator.' });
}
