import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { imageFrom } from '@/lib/initiativesServer';
import { logAudit, clientIp } from '@/lib/audit';
import { purgePublic } from '@/lib/purgePublic';
import { ok, fail, readJson } from '@/lib/api';
import { INITIATIVE_SLUGS, cleanActivity } from '@/lib/initiatives';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* POST — add an activity to an initiative. Drafts unless `published`. */
export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  if (!INITIATIVE_SLUGS.includes(b.initiative_slug)) return fail('INVALID', 400, { message: 'Choose an initiative.' });
  const { row, errors } = cleanActivity(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { message: Object.values(errors)[0], errors });
  const img = await imageFrom(b);
  if (img.error) return fail('INVALID', 400, { message: img.error });
  const { data, error } = await supabaseAdmin().from('tnr_initiative_activities')
    .insert({ ...row, initiative_slug: b.initiative_slug, image_url: img.url || null, created_by: admin.username })
    .select('*').maybeSingle();
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save the activity.', detail: error.message });
  await logAudit({ action: 'INITIATIVE_ACTIVITY_ADDED', actor: admin.username, details: `${b.initiative_slug}: ${row.title}`, ip: clientIp(req) });
  purgePublic('/initiatives', `/initiatives/${b.initiative_slug}`);
  return ok({ activity: data });
}
