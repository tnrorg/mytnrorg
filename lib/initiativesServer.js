import 'server-only';
import { INITIATIVES, initiativeBySlug } from '@/lib/initiatives';
import { ACTIVE_STATUSES } from '@/lib/membershipStats';
import { publicSelect, publicSelectBase, publicStatus } from '@/lib/opportunities';
import { PUBLIC_PROJECT_COLUMNS, summarise } from '@/lib/projects';
import { uploadDataUrl } from '@/lib/storage';

/* Public activity columns — an explicit list, never `*`, so an internal
   column (who created it) cannot reach the website. */
export const PUBLIC_ACTIVITY_COLUMNS =
  'id, initiative_slug, title, description, activity_date, location, image_url, link_url, created_at';

/** The stored text merged over the built-in defaults, for all six. A missing
 *  table (migration not run) still yields six pages with their taglines. */
export async function loadInitiatives(sb) {
  let rows = [];
  try {
    const { data, error } = await sb.from('tnr_initiatives').select('*');
    if (!error) rows = data || [];
  } catch { /* defaults */ }
  const by = Object.fromEntries(rows.map(r => [r.slug, r]));
  return INITIATIVES.map(i => {
    const r = by[i.slug] || {};
    return {
      slug: i.slug, title: i.title, icon: i.icon,
      tagline: r.tagline || i.tagline,
      about: r.about || '',
      focus: Array.isArray(r.focus) ? r.focus : [],
      cover_url: r.cover_url || null,
      contact_note: r.contact_note || '',
      updated_at: r.updated_at || null,
    };
  });
}

/** How many active members chose any of these contribution areas. A count
 *  only — no names. */
export async function interestedCount(sb, areas) {
  if (!areas?.length) return null;
  try {
    const { count, error } = await sb.from('membership_members')
      .select('id', { count: 'exact', head: true })
      .in('status', ACTIVE_STATUSES).is('deleted_at', null)
      .overlaps('contribution_areas', areas);
    return error ? null : (count ?? 0);
  } catch { return null; }
}

/** Open, published opportunities in these categories (public teaser columns). */
export async function relatedOpportunities(sb, cats, limit = 6) {
  if (!cats?.length) return [];
  const build = (cols) => sb.from('opportunities').select(cols)
    .eq('status', 'published').in('category', cats)
    .order('deadline', { ascending: true, nullsFirst: false }).limit(limit * 2);
  let { data, error } = await build(publicSelect());
  if (error) ({ data, error } = await build(publicSelectBase()));
  if (error) return [];
  const now = Date.now();
  return (data || []).map(o => ({ ...o, state: publicStatus(o, now) }))
    .filter(o => o.state !== 'closed' && o.state !== 'draft').slice(0, limit);
}

/** Published development projects and their roll-up, for Projects & Impact. */
export async function projectsSummary(sb) {
  try {
    const { data, error } = await sb.from('tnr_projects').select(PUBLIC_PROJECT_COLUMNS)
      .eq('published', true).order('sort_order').order('created_at', { ascending: false });
    if (error) return null;
    const list = data || [];
    return { stats: summarise(list), projects: list.slice(0, 6) };
  } catch { return null; }
}

export async function publishedActivities(sb, slug, limit = 50) {
  try {
    let q = sb.from('tnr_initiative_activities').select(PUBLIC_ACTIVITY_COLUMNS).eq('published', true)
      .order('activity_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(limit);
    if (slug) q = q.eq('initiative_slug', slug);
    const { data, error } = await q;
    return error ? [] : (data || []);
  } catch { return []; }
}

/** An uploaded photo (data URL) for an activity → stored URL, or an error. */
export async function imageFrom(b) {
  if (!b.image_data) return { url: undefined };
  if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(b.image_data))
    return { error: 'The photo must be a PNG, JPG or WEBP image.' };
  if (b.image_data.length > 6_000_000) return { error: 'Keep the photo under about 4 MB.' };
  const url = await uploadDataUrl(b.image_data, 'initiatives');
  return url ? { url } : { error: 'The photo could not be uploaded.' };
}

export { initiativeBySlug };
