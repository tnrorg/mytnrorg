import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { SITE_PAGES, cleanSitePage, sitePageBySlug } from '@/lib/sitePages';
import { loadAllSitePages } from '@/lib/sitePagesServer';

export const dynamic = 'force-dynamic';

const HINT = 'Administrator: run supabase/migration_site_pages.sql in Supabase.';

/* Admin → Website Content → Site Pages. Under the `content` permission area
   (lib/adminScopes.js), enforced centrally by requireAdmin. */
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const { rows, needsMigration } = await loadAllSitePages(supabaseAdmin());
  const bySlug = Object.fromEntries(rows.map(r => [r.slug, r]));
  return ok({
    pages: SITE_PAGES.map(p => ({ ...p, stored: bySlug[p.slug] || null })),
    needsMigration, hint: needsMigration ? HINT : undefined,
  });
}

export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const slug = String(b.slug || '');
  if (!sitePageBySlug(slug)) return fail('INVALID', 400, { message: 'Unknown page.' });
  const { row, errors } = cleanSitePage(slug, b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });

  const sb = supabaseAdmin();
  const record = { slug, ...row, updated_at: new Date().toISOString(), updated_by: admin?.username || 'admin' };
  const { data: existing, error: readErr } = await sb.from('tnr_site_pages').select('slug').eq('slug', slug).maybeSingle();
  if (readErr) return fail('SAVE_FAILED', 500, { message: 'Could not save.', hint: HINT, detail: readErr.message });
  const { error } = existing
    ? await sb.from('tnr_site_pages').update(record).eq('slug', slug)
    : await sb.from('tnr_site_pages').insert(record);
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save.', hint: HINT, detail: error.message });

  await logAudit({ action: row.published ? 'SITE_PAGE_PUBLISHED' : 'SITE_PAGE_SAVED',
    actor: admin?.username || 'admin', details: slug, ip: clientIp(req) });
  return ok({ message: row.published ? 'Published.' : 'Saved as a draft — not shown on the website.' });
}
