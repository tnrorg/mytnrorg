import { ok } from '@/lib/api';
import { requireVfp, membersOf, loadTasks, coordinatorsOf, pendingApplications } from '@/lib/ucOfficeServer';
import { taskMetrics, designationLabel } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* The Village Focal Person's dashboard. The village is the one in the
   caller's ACTIVE appointment — there is no parameter to choose another. */
export async function GET(req) {
  const g = await requireVfp(req); if (g.res) return g.res;
  const { sb, office, member } = g;
  const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
  const [members, tasks, coords, issues, reports, ann, acts, pending] = await Promise.all([
    membersOf(sb, { villageId: office.village_id }),
    loadTasks(sb, { level: 'village', villageId: office.village_id, assigneeId: member.id }),
    coordinatorsOf(sb, office.union_council_id),
    sb.from('uc_issues').select('*').eq('village_id', office.village_id).eq('reported_by', member.id).order('created_at', { ascending: false }).then(r => r.data || []),
    sb.from('uc_reports').select('*').eq('kind', 'village').eq('village_id', office.village_id).order('period', { ascending: false }).then(r => r.data || []),
    sb.from('uc_announcements').select('id, audience, title, body, created_at').eq('union_council_id', office.union_council_id).order('created_at', { ascending: false }).limit(20).then(r => r.data || []),
    sb.from('uc_activities').select('*').eq('village_id', office.village_id).eq('recorded_by', member.id).order('activity_date', { ascending: false }).limit(100).then(r => r.data || []),
    pendingApplications(sb, office.uc_name, office.village_name),
  ]);
  const m = taskMetrics(tasks);
  return ok({
    me: { id: member.id, full_name: member.full_name, membership_id: member.membership_id, photo_url: member.photo_url, appointed_at: office.appointed_at },
    village: { id: office.village_id, name: office.village_name }, council: { id: office.union_council_id, name: office.uc_name },
    coordinators: coords.filter(c => !c.expired).map(c => ({ name: c.member?.full_name, designation: designationLabel(c.designation), photo_url: c.member?.photo_url })),
    kpis: {
      approved_members: members.length,
      new_registrations_30d: members.filter(x => (x.approved_at || x.created_at) >= since30).length,
      pending_applications: pending.length,
      assigned_tasks: m.assigned, pending_tasks: m.pending, completed_tasks: m.completed, overdue_tasks: m.overdue,
      issues_reported: issues.length, activities: acts.length,
    },
    tasks, issues, reports, announcements: ann, activities: acts,
    generated_at: new Date().toISOString(),
  });
}
