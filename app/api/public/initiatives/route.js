import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok } from '@/lib/api';
import { loadInitiatives, publishedActivities } from '@/lib/initiativesServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Public: the six initiatives with their tagline and how many published
   activities each has. Drafts are never counted. */
export async function GET() {
  const sb = supabaseAdmin();
  const [list, acts] = await Promise.all([loadInitiatives(sb), publishedActivities(sb, null, 500)]);
  const counts = {};
  for (const a of acts) counts[a.initiative_slug] = (counts[a.initiative_slug] || 0) + 1;
  return ok({
    initiatives: list.map(i => ({
      slug: i.slug, title: i.title, icon: i.icon, tagline: i.tagline,
      cover_url: i.cover_url, activities: counts[i.slug] || 0,
    })),
    latest: acts.slice(0, 6),
  });
}
