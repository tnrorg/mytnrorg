import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail } from '@/lib/api';
import { taskMetrics, APPROVED_STATUSES } from '@/lib/ucOffice';
import {
  SCHEMA_HINT, missing, ucOverview, coordinatorsOf, loadTasks, namesOf, pendingApplications,
  vfpPerformance, coordinatorPerformance,
} from '@/lib/ucOfficeServer';

export const dynamic = 'force-dynamic';

/* Admin → UC Management. Membership permission area (lib/adminScopes.js,
 * segment `uc-office`), enforced centrally by requireAdmin. Approving a VFP
 * additionally requires a Super Admin (see ./vfp).
 *
 *   GET            every Union Council with its headline numbers (cross-UC).
 *   GET ?uc=<id>   one council in full: overview, team, villages and VFPs,
 *                  nominations, tasks, issues, reports, performance.
 * Everything is read from records at request time; nothing is cached. */
export async function GET(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const ucId = new URL(req.url).searchParams.get('uc');
  const isSuper = isSuperAdmin(admin);

  const { data: councils, error } = await sb.from('membership_union_councils').select('id, name, active, sort_order')
    .order('sort_order').order('name');
  if (error) return ok({ councils: [], isSuper, hint: 'Administrator: run supabase/migration_areas.sql.' });

  const probe = await sb.from('uc_coordinator_assignments').select('id').limit(1);
  if (probe.error && missing(probe.error)) return ok({ councils, isSuper, needsMigration: true, hint: SCHEMA_HINT });

  if (!ucId) {
    const [{ data: members }, { data: coords }, { data: vfps }, { data: villages }, { data: tasks }, { data: noms }] = await Promise.all([
      sb.from('membership_members').select('union_council_id, status').is('deleted_at', null).in('status', APPROVED_STATUSES),
      sb.from('uc_coordinator_assignments').select('union_council_id').eq('status', 'active'),
      sb.from('vfp_appointments').select('union_council_id').eq('status', 'active'),
      sb.from('membership_villages').select('union_council_id'),
      sb.from('uc_tasks').select('union_council_id, status, due_date, completed_at'),
      sb.from('vfp_nominations').select('union_council_id').in('status', ['pending', 'clarification']),
    ]);
    const n = (rows, id) => (rows || []).filter(r => r.union_council_id === id).length;
    return ok({
      isSuper,
      unlinked_members: (members || []).filter(m => !m.union_council_id).length,
      pending_nominations: (noms || []).length,
      councils: councils.map(c => ({
        ...c,
        approved_members: n(members, c.id), villages: n(villages, c.id),
        coordinators: n(coords, c.id), vfps: n(vfps, c.id), pending_nominations: n(noms, c.id),
        tasks: taskMetrics((tasks || []).filter(t => t.union_council_id === c.id)),
      })),
    });
  }

  const uc = councils.find(c => c.id === ucId);
  if (!uc) return fail('NOT_FOUND', 404, { message: 'Union Council not found.' });

  const [overview, team, tasks, issues, reports, noms, pending, vfpPerf, coordPerf, acts] = await Promise.all([
    ucOverview(sb, uc),
    coordinatorsOf(sb, uc.id, { all: true }),
    loadTasks(sb, { ucId: uc.id }),
    sb.from('uc_issues').select('*').eq('union_council_id', uc.id).order('created_at', { ascending: false }).then(r => r.data || []),
    sb.from('uc_reports').select('*').eq('union_council_id', uc.id).order('period', { ascending: false }).then(r => r.data || []),
    sb.from('vfp_nominations').select('*').eq('union_council_id', uc.id).order('created_at', { ascending: false }).then(r => r.data || []),
    pendingApplications(sb, uc.name),
    vfpPerformance(sb, uc.id),
    coordinatorPerformance(sb, uc.id),
    sb.from('uc_activities').select('*').eq('union_council_id', uc.id).order('activity_date', { ascending: false }).limit(200).then(r => r.data || []),
  ]);
  const people = await namesOf(sb, [...issues.map(i => i.reported_by), ...reports.map(r => r.author_id), ...noms.map(n => n.member_id), ...noms.map(n => n.nominated_by), ...acts.map(a => a.recorded_by)]);
  const vName = Object.fromEntries(overview.villages.map(v => [v.id, v.name]));
  const who = (id) => people[id]?.full_name || '—';

  return ok({
    isSuper, uc, overview, team, tasks,
    issues: issues.map(i => ({ ...i, village: vName[i.village_id] || null, reporter: who(i.reported_by) })),
    reports: reports.map(r => ({ ...r, village: vName[r.village_id] || null, author: who(r.author_id) })),
    nominations: noms.map(n => ({ ...n, village: vName[n.village_id] || '', member: people[n.member_id] || null, nominator: n.nominated_by ? who(n.nominated_by) : `${n.nominated_by_admin} (Admin)` })),
    pending_applications: pending.map(({ id, reference_no, full_name, village, status, created_at }) => ({ id, reference_no, full_name, village, status, created_at })),
    performance: { vfps: vfpPerf, coordinators: coordPerf },
    activities: acts.map(a => ({ ...a, village: vName[a.village_id] || null, recorder: who(a.recorded_by) })),
    generated_at: new Date().toISOString(),
  });
}
