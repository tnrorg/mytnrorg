import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { purgePublic } from '@/lib/purgePublic';
import { ok, fail, readJson } from '@/lib/api';
import { cleanActivity } from '@/lib/initiatives';
import { imageFrom } from '@/lib/initiativesServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* PATCH — edit, publish or unpublish an activity. */
export async function PATCH(req, props) {
  const { id } = await props.params;
  const { admin, res } = await requireAdmin(req); if (res) return res;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Activity not found.' });
  const sb = supabaseAdmin();
  const { data: cur } = await sb.from('tnr_initiative_activities').select('*').eq('id', id).maybeSingle();
  if (!cur) return fail('NOT_FOUND', 404, { message: 'Activity not found.' });
  const b = await readJson(req);
  const { row, errors } = cleanActivity({ ...cur, ...b });
  if (Object.keys(errors).length) return fail('INVALID', 400, { message: Object.values(errors)[0], errors });
  const img = await imageFrom(b);
  if (img.error) return fail('INVALID', 400, { message: img.error });
  const patch = { ...row, updated_at: new Date().toISOString() };
  if (img.url) patch.image_url = img.url; else if (b.image_url === null) patch.image_url = null;
  const { error } = await sb.from('tnr_initiative_activities').update(patch).eq('id', id);
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save the activity.', detail: error.message });
  await logAudit({ action: 'INITIATIVE_ACTIVITY_UPDATED', actor: admin.username,
    details: `${cur.initiative_slug}: ${row.title}${cur.published !== row.published ? (row.published ? ' (published)' : ' (unpublished)') : ''}`, ip: clientIp(req) });
  purgePublic('/initiatives', `/initiatives/${cur.initiative_slug}`);
  return ok({ saved: true });
}

/* DELETE — remove an activity. */
export async function DELETE(req, props) {
  const { id } = await props.params;
  const { admin, res } = await requireAdmin(req); if (res) return res;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Activity not found.' });
  const sb = supabaseAdmin();
  const { data: cur } = await sb.from('tnr_initiative_activities').select('initiative_slug, title').eq('id', id).maybeSingle();
  if (!cur) return fail('NOT_FOUND', 404, { message: 'Activity not found.' });
  const { error } = await sb.from('tnr_initiative_activities').delete().eq('id', id);
  if (error) return fail('DELETE_FAILED', 500, { message: 'Could not delete.', detail: error.message });
  await logAudit({ action: 'INITIATIVE_ACTIVITY_DELETED', actor: admin.username, details: `${cur.initiative_slug}: ${cur.title}`, ip: clientIp(req) });
  purgePublic('/initiatives', `/initiatives/${cur.initiative_slug}`);
  return ok({ deleted: true });
}
