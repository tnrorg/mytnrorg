import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok, fail } from '@/lib/api';
import {
  loadInitiatives, publishedActivities, interestedCount, relatedOpportunities, projectsSummary, initiativeBySlug,
} from '@/lib/initiativesServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Public: one initiative — its text, published activities, and the related
   records TNR already keeps (open opportunities, a count of members who chose
   to help in this area, and for Projects & Impact the published projects). */
export async function GET(req, props) {
  const { slug } = await props.params;
  const def = initiativeBySlug(slug);
  if (!def) return fail('NOT_FOUND', 404, { message: 'No such initiative.' });
  const sb = supabaseAdmin();
  const [list, activities, interested, opportunities, projects] = await Promise.all([
    loadInitiatives(sb),
    publishedActivities(sb, slug),
    interestedCount(sb, def.areas),
    relatedOpportunities(sb, def.oppCategories),
    def.showsProjects ? projectsSummary(sb) : Promise.resolve(null),
  ]);
  const initiative = list.find(i => i.slug === slug);
  return ok({
    initiative,
    activities,
    interested,
    areas: def.areas,
    opportunities,
    projects,
    others: list.filter(i => i.slug !== slug).map(i => ({ slug: i.slug, title: i.title, icon: i.icon, tagline: i.tagline })),
  });
}
