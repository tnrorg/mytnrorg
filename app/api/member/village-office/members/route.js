import { ok } from '@/lib/api';
import { requireVfp, membersOf } from '@/lib/ucOfficeServer';

export const dynamic = 'force-dynamic';

/* The VFP's village directory: approved members of THEIR village only,
   directory columns only (no contact details). Read-only — a VFP cannot
   approve, change or remove membership records. */
const PAGE = 25;
export async function GET(req) {
  const g = await requireVfp(req); if (g.res) return g.res;
  const p = new URL(req.url).searchParams;
  let rows = await membersOf(g.sb, { villageId: g.office.village_id });
  const q = String(p.get('q') || '').trim().toLowerCase();
  if (q) rows = rows.filter(m => `${m.full_name} ${m.membership_id} ${m.profession || ''} ${m.field_of_study || ''}`.toLowerCase().includes(q));
  const edu = p.get('education'); if (edu) rows = rows.filter(m => m.education_level === edu);
  if (p.get('sort') === 'newest') rows.sort((a, b) => String(b.approved_at || b.created_at).localeCompare(String(a.approved_at || a.created_at)));
  const page = Math.max(1, Number(p.get('page')) || 1);
  return ok({ members: rows.slice((page - 1) * PAGE, page * PAGE), page, pages: Math.max(1, Math.ceil(rows.length / PAGE)), total: rows.length });
}
