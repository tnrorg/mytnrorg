import { ok } from '@/lib/api';
import { requireUcCoordinator, ucOverview, loadTasks, vfpPerformance, namesOf } from '@/lib/ucOfficeServer';
import { designationLabel } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* The UC Coordinator's dashboard. ?uc= picks one of the councils the caller
   is appointed to; anything else is refused by the guard. */
export async function GET(req) {
  const uc = new URL(req.url).searchParams.get('uc');
  const g = await requireUcCoordinator(req, uc); if (g.res) return g.res;
  const { sb, office, offices, member } = g;
  const council = { id: office.union_council_id, name: office.name };
  const [overview, myTasks, villageTasks, noms, perf, ann] = await Promise.all([
    ucOverview(sb, council),
    loadTasks(sb, { ucId: council.id, level: 'uc', assigneeId: member.id }),
    loadTasks(sb, { ucId: council.id, level: 'village' }),
    sb.from('vfp_nominations').select('*').eq('union_council_id', council.id).order('created_at', { ascending: false }).limit(100).then(r => r.data || []),
    vfpPerformance(sb, council.id),
    sb.from('uc_announcements').select('*').eq('union_council_id', council.id).order('created_at', { ascending: false }).limit(30).then(r => r.data || []),
  ]);
  const people = await namesOf(sb, [...noms.map(n => n.member_id), ...noms.map(n => n.nominated_by)]);
  const vName = Object.fromEntries(overview.villages.map(v => [v.id, v.name]));
  return ok({
    me: { id: member.id, full_name: member.full_name, membership_id: member.membership_id, photo_url: member.photo_url,
      designation: office.designation, designation_label: designationLabel(office.designation) },
    council, offices: offices.uc.map(o => ({ id: o.union_council_id, name: o.name, designation: o.designation })),
    overview, my_tasks: myTasks, village_tasks: villageTasks,
    nominations: noms.map(n => ({ ...n, village: vName[n.village_id] || '', member: people[n.member_id] || null,
      nominator: n.nominated_by ? people[n.nominated_by]?.full_name : `${n.nominated_by_admin} (Admin)` })),
    performance: perf, announcements: ann, generated_at: new Date().toISOString(),
  });
}
