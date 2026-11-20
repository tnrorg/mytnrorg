import { ok, fail } from '@/lib/api';
import { requireUcCoordinator, membersOf, pendingApplications, villageInUc } from '@/lib/ucOfficeServer';

export const dynamic = 'force-dynamic';

/* UC member directory and registration monitoring for the coordinator.
 *   ?view=members  approved members of the council (or one of its villages)
 *   ?view=pending  applications still awaiting a decision — names, village
 *                  and date only. Coordinators do not approve memberships.
 * Directory columns only (lib/ucOfficeServer DIRECTORY_COLS): no email,
 * mobile, date of birth, address or CNIC. */
const PAGE = 25;
export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const g = await requireUcCoordinator(req, p.get('uc')); if (g.res) return g.res;
  const { sb, office } = g;
  const villageId = p.get('village') || '';
  let village = null;
  if (villageId) {
    village = await villageInUc(sb, office.union_council_id, villageId);
    if (!village) return fail('FORBIDDEN', 403, { message: 'That village is not in your Union Council.' });
  }
  if (p.get('view') === 'pending') {
    const rows = await pendingApplications(sb, office.name, village?.name);
    return ok({ applications: rows.map(({ id, reference_no, full_name, village: v, status, created_at }) => ({ id, reference_no, full_name, village: v, status, created_at })) });
  }
  let rows = await membersOf(sb, { ucId: office.union_council_id, villageId: village?.id });
  const q = String(p.get('q') || '').trim().toLowerCase();
  if (q) rows = rows.filter(m => `${m.full_name} ${m.membership_id} ${m.profession || ''} ${m.field_of_study || ''}`.toLowerCase().includes(q));
  const edu = p.get('education'); if (edu) rows = rows.filter(m => m.education_level === edu);
  const sort = p.get('sort');
  if (sort === 'newest') rows.sort((a, b) => String(b.approved_at || b.created_at).localeCompare(String(a.approved_at || a.created_at)));
  const page = Math.max(1, Number(p.get('page')) || 1);
  const summary = {
    total: rows.length,
    education: count(rows.map(m => m.education_level || 'Not stated')),
    profession: count(rows.map(m => m.profession === 'Other' ? (m.profession_other || 'Other') : (m.profession || m.current_position || 'Not stated'))),
  };
  return ok({ members: rows.slice((page - 1) * PAGE, page * PAGE), page, pages: Math.max(1, Math.ceil(rows.length / PAGE)), summary });
}
function count(list) {
  const m = {};
  for (const x of list) m[x] = (m[x] || 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([label, n]) => ({ label, n }));
}
