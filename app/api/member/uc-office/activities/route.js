import { ok, fail, readJson } from '@/lib/api';
import { requireUcCoordinator, villageInUc, namesOf } from '@/lib/ucOfficeServer';
import { cleanActivity } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Activities recorded in the council (meetings held, awareness drives,
   follow-ups) by its coordinators and VFPs. */
export async function GET(req) {
  const g = await requireUcCoordinator(req, new URL(req.url).searchParams.get('uc')); if (g.res) return g.res;
  const { data } = await g.sb.from('uc_activities').select('*').eq('union_council_id', g.office.union_council_id).order('activity_date', { ascending: false }).limit(300);
  const people = await namesOf(g.sb, [...(data || []).map(a => a.recorded_by), ...(data || []).map(a => a.member_id)]);
  const { data: vs } = await g.sb.from('membership_villages').select('id, name').eq('union_council_id', g.office.union_council_id);
  const vName = Object.fromEntries((vs || []).map(v => [v.id, v.name]));
  return ok({ activities: (data || []).map(a => ({ ...a, village: vName[a.village_id] || null, recorder: people[a.recorded_by]?.full_name || '—', member: a.member_id ? people[a.member_id]?.full_name : null })) });
}

export async function POST(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { row, errors } = cleanActivity(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  let villageId = null;
  if (b.village_id) {
    const v = await villageInUc(g.sb, g.office.union_council_id, b.village_id);
    if (!v) return fail('FORBIDDEN', 403, { message: 'That village is not in your Union Council.' });
    villageId = v.id;
  }
  const { error } = await g.sb.from('uc_activities').insert({ ...row, union_council_id: g.office.union_council_id, village_id: villageId, recorded_by: g.member.id });
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save the activity.' });
  return ok({ message: 'Activity recorded.' });
}
