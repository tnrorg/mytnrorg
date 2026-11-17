import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { audit } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Authorised signatories — who may approve letters and whose signature is applied.
 *   GET   signatories (+ admin accounts to link, for super admins)
 *   POST  { id?, admin_user_id, display_name, title, org_line, signature_url, active }
 *         Super admin only. A signatory approves only when signed in to the
 *         admin account linked here. The signature image must be the approved
 *         one; leaving it empty uses the Membership Certificate's signature. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('endorsement_signatories').select('*').order('created_at');
  if (error) return fail('LOAD_FAILED', 500, { message: error.message });
  let admins = [];
  if (isSuperAdmin(admin)) {
    const r = await sb.from('admin_users').select('id, username, full_name, role').order('username');
    admins = r.data || [];
  }
  return ok({ signatories: data || [], admins, me: admin.sub || null, isSuper: isSuperAdmin(admin) });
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
    admin_user_id: UUID.test(String(b.admin_user_id || '')) ? b.admin_user_id : null,
    active: b.active !== false,
    updated_at: new Date().toISOString(),
  };
  if (row.display_name.length < 2 || row.title.length < 2) return fail('MISSING', 400, { message: 'Name and title are required.' });
  if (row.admin_user_id) {
    const { data: a } = await sb.from('admin_users').select('id').eq('id', row.admin_user_id).maybeSingle();
    if (!a) return fail('BAD_ADMIN', 400, { message: 'That admin account does not exist.' });
  }
  const q = UUID.test(String(b.id || ''))
    ? sb.from('endorsement_signatories').update(row).eq('id', b.id).select('*').single()
    : sb.from('endorsement_signatories').insert(row).select('*').single();
  const { data, error } = await q;
  if (error) return fail('SAVE_FAILED', 400, { message: /unique/.test(error.message) ? 'That admin account is already linked to another signatory.' : error.message });
  await audit(sb, null, 'signatory_saved', admin, { meta: { id: data.id, name: data.display_name, linked: !!data.admin_user_id, active: data.active } });
  return ok({ signatory: data, message: 'Saved.' });
}
