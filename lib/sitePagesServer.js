import 'server-only';
import { SITE_PAGE_SLUGS } from './sitePages';

/* Stored site pages. A missing table (migration not yet run) reads as "no
   pages stored", so every page still renders its default or empty state. */
const COLS = 'slug, intro, body, items, published, updated_at';

export async function loadSitePage(sb, slug) {
  if (!SITE_PAGE_SLUGS.includes(slug)) return null;
  const { data, error } = await sb.from('tnr_site_pages').select(COLS).eq('slug', slug).maybeSingle();
  return error ? null : (data || null);
}

export async function loadAllSitePages(sb) {
  const { data, error } = await sb.from('tnr_site_pages').select(COLS + ', updated_by');
  if (error) return { rows: [], needsMigration: true };
  return { rows: data || [], needsMigration: false };
}
