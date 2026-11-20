import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok, fail } from '@/lib/api';
import {
  loadInitiatives, publishedActivities, interestedCount, relatedOpportunities, initiativeBySlug,
} from '@/lib/initiativesServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Public: one initiative — its text, its admin-published activities (for
   Projects & Impact: TNR's own projects), open opportunities in the area and
   a count of members who chose to help in it. Nothing from Roundu Statistics. */
export async function GET(req, props) {
  const { slug } = await props.params;
  const def = initiativeBySlug(slug);
  if (!def) return fail('NOT_FOUND', 404, { message: 'No such initiative.' });
  const sb = supabaseAdmin();
  const [list, activities, interested, opportunities] = await Promise.all([
    loadInitiatives(sb),
    publishedActivities(sb, slug),
    interestedCount(sb, def.areas),
    relatedOpportunities(sb, def.oppCategories),
  ]);
  const initiative = list.find(i => i.slug === slug);
  return ok({
    initiative,
    activities,
    interested,
    areas: def.areas,
    opportunities,
    others: list.filter(i => i.slug !== slug).map(i => ({ slug: i.slug, title: i.title, icon: i.icon, tagline: i.tagline })),
  });
}
