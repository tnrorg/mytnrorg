import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { audit, contactSource } from '@/lib/endorsementsServer';
import { uploadDataUrl } from '@/lib/storage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Signatories — the name, title and SIGNATURE printed on a letter.
 *   GET   signatories
 *   POST  { id?, display_name, title, org_line, active,
 *           signature_data?  (PNG/JPEG data URL — an uploaded signature),
 *           signature_url?   (an already-uploaded https image), remove_signature? }
 *         Super admin only. Approval itself is a super-admin action
 *         (see [id]/route.js); a signatory is whose signature it applies.
 *         With no uploaded signature, the Membership Certificate's is used. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('endorsement_signatories').select('*').order('created_at');
  if (error) return fail('LOAD_FAILED', 500, { message: error.message });
  let fallback = '/signature.png';
  try {
    const { data: cs } = await sb.from('certificate_settings').select('signature_url').eq('id', 1).maybeSingle();
    if (cs?.signature_url) fallback = cs.signature_url;
  } catch { /* default */ }
  const contact = await contactSource(sb);
  return ok({ signatories: data || [], certificateSignature: fallback, contact, isSuper: isSuperAdmin(admin) });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  if (!isSuperAdmin(admin)) return fail('FORBIDDEN', 403, { message: 'Only a super admin can configure signatories.' });
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const row = {
    display_name: String(b.display_name || '').trim().slice(0, 120),
    title: String(b.title || '').trim().slice(0, 120),
    org_line: String(b.org_line || 'Tehreek-e-Nojawanan Roundu (TNR)').trim().slice(0, 160),
    signature_url: /^https:\/\//i.test(String(b.signature_url || '')) || /^\/[\w./-]+\.(png|jpe?g)$/i.test(String(b.signature_url || '')) ? String(b.signature_url).trim() : null,
    active: b.active !== false,
    updated_at: new Date().toISOString(),
  };
  if (row.display_name.length < 2 || row.title.length < 2) return fail('MISSING', 400, { message: 'Name and title are required.' });
  // An uploaded signature: PNG (ideally transparent) or JPEG, at most 2 MB.
  if (b.signature_data) {
    const m = String(b.signature_data).match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return fail('BAD_SIGNATURE', 400, { message: 'Upload the signature as a PNG or JPG image.' });
    if (m[2].length * 0.75 > 2 * 1024 * 1024) return fail('BAD_SIGNATURE', 400, { message: 'The signature image must be under 2 MB.' });
    try { row.signature_url = await uploadDataUrl(b.signature_data, 'certificates'); }
    catch (e) { return fail('UPLOAD_FAILED', 500, { message: e?.message || 'The signature could not be uploaded.' }); }
  } else if (b.remove_signature === true) {
    row.signature_url = null;
  } else if (!('signature_url' in b) && UUID.test(String(b.id || ''))) {
    delete row.signature_url;     // editing name/title only: keep the stored signature
  }
  const q = UUID.test(String(b.id || ''))
    ? sb.from('endorsement_signatories').update(row).eq('id', b.id).select('*').single()
    : sb.from('endorsement_signatories').insert(row).select('*').single();
  const { data, error } = await q;
  if (error) return fail('SAVE_FAILED', 400, { message: /unique/.test(error.message) ? 'That admin account is already linked to another signatory.' : error.message });
  await audit(sb, null, 'signatory_saved', admin, { meta: { id: data.id, name: data.display_name, signature: data.signature_url ? 'uploaded' : 'certificate default', active: data.active } });
  return ok({ signatory: data, message: 'Saved.' });
}
