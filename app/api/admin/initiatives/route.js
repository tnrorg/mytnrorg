import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { uploadDataUrl } from '@/lib/storage';
import { logAudit, clientIp } from '@/lib/audit';
import { purgePublic } from '@/lib/purgePublic';
import { ok, fail, readJson } from '@/lib/api';
import { INITIATIVE_SLUGS, cleanInitiative } from '@/lib/initiatives';
import { loadInitiatives } from '@/lib/initiativesServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
const MIGRATION_HINT = 'Administrator: run supabase/migration_initiatives.sql.';

/* GET — the six initiatives (text) and ALL their activities, drafts included. */
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const initiatives = await loadInitiatives(sb);
  const { data, error } = await sb.from('tnr_initiative_activities').select('*')
    .order('activity_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
  return ok({ initiatives, activities: data || [], needsMigration: !!error });
}

/* PATCH { slug, tagline, about, focus[], contact_note, cover_data? | cover_url:null } */
export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  if (!INITIATIVE_SLUGS.includes(b.slug)) return fail('NOT_FOUND', 404, { message: 'No such initiative.' });
  const { row, errors } = cleanInitiative(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { message: Object.values(errors)[0], errors });

  const patch = { ...row, updated_at: new Date().toISOString(), updated_by: admin.username };
  if (b.cover_data) {
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(b.cover_data))
      return fail('INVALID', 400, { message: 'The cover must be a PNG, JPG or WEBP image.' });
    if (b.cover_data.length > 6_000_000) return fail('INVALID', 400, { message: 'Keep the cover image under about 4 MB.' });
    patch.cover_url = await uploadDataUrl(b.cover_data, 'initiatives');
    if (!patch.cover_url) return fail('UPLOAD_FAILED', 500, { message: 'The cover image could not be uploaded.' });
  } else if (b.cover_url === null) patch.cover_url = null;

  const { error } = await supabaseAdmin().from('tnr_initiatives').update(patch).eq('slug', b.slug);
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save.', detail: /relation|does not exist/i.test(error.message) ? MIGRATION_HINT : error.message });
  await logAudit({ action: 'INITIATIVE_UPDATED', actor: admin.username, details: b.slug, ip: clientIp(req) });
  purgePublic('/initiatives', `/initiatives/${b.slug}`);
  return ok({ saved: true });
}
