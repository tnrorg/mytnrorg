import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok, fail } from '@/lib/api';
import { sitePageBySlug, effectivePage } from '@/lib/sitePages';
import { loadSitePage } from '@/lib/sitePagesServer';

export const dynamic = 'force-dynamic';

/* Public: one site page — the admin's PUBLISHED version, otherwise the
   built-in default (Help, Privacy, Terms, Accessibility), otherwise an empty
   page that says it is being prepared. Drafts never leave the server. */
export async function GET(_req, { params }) {
  const { slug } = await params;
  if (!sitePageBySlug(slug)) return fail('NOT_FOUND', 404, { message: 'Page not found.' });
  const stored = await loadSitePage(supabaseAdmin(), slug).catch(() => null);
  const page = effectivePage(slug, stored);
  return ok({ page: {
    slug: page.slug, title: page.title, intro: page.intro, body: page.body,
    items: page.items, updated_at: page.updated_at, source: page.source,
  } });
}
