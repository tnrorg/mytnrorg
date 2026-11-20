import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { cleanRole, APPLICATION_STATUSES } from '@/lib/volunteer';

export const dynamic = 'force-dynamic';

/* Admin → Volunteering: create and publish volunteer roles, and decide on the
   members who applied. Membership permission area (lib/adminScopes.js),
   enforced centrally by requireAdmin. Until now roles could only be read by
   members — nothing could create one, so the portal's Volunteer page was
   always empty. */
const HINT = 'Administrator: run supabase/migration_membership_phase6.sql in Supabase.';

export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const { data: roles, error } = await sb.from('volunteer_opportunities')
    .select('id, title, area, description, requirements, status, created_by, created_at')
    .order('created_at', { ascending: false });
  if (error) return ok({ roles: [], applications: [], hint: HINT });

  const { data: apps } = await sb.from('volunteer_assignments')
    .select('id, volunteer_opportunity_id, member_id, status, task, created_at')
    .order('created_at', { ascending: false }).limit(1000);
  const ids = [...new Set((apps || []).map(a => a.member_id))];
  let people = {};
  if (ids.length) {
    const { data: ms } = await sb.from('membership_members')
      .select('id, full_name, membership_id, email, mobile, union_council').in('id', ids);
    people = Object.fromEntries((ms || []).map(m => [m.id, m]));
  }
  return ok({
    roles: roles || [],
    applications: (apps || []).map(a => ({ ...a, member: people[a.member_id] || null })),
  });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();

  // Decide on an application.
  if (b.action === 'application') {
    if (!b.id || !APPLICATION_STATUSES.includes(b.status)) return fail('INVALID', 400, { message: 'Choose a status.' });
    const patch = { status: b.status };
    if (b.task !== undefined) patch.task = String(b.task || '').trim().slice(0, 300) || null;
    const { error } = await sb.from('volunteer_assignments').update(patch).eq('id', b.id);
    if (error) return fail('SAVE_FAILED', 500, { message: 'Could not update.', detail: error.message });
    await logAudit({ action: 'VOLUNTEER_APPLICATION_' + b.status.toUpperCase(), actor: admin?.username || 'admin', details: String(b.id), ip: clientIp(req) });
    return ok({ message: 'Updated.' });
  }

  // Create or edit a role.
  const { row, errors } = cleanRole(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
  const q = b.id
    ? sb.from('volunteer_opportunities').update(row).eq('id', b.id)
    : sb.from('volunteer_opportunities').insert({ ...row, created_by: admin?.username || 'admin' });
  const { error } = await q;
  if (error) return fail('SAVE_FAILED', 500, { message: 'Could not save.', hint: HINT, detail: error.message });
  await logAudit({ action: b.id ? 'VOLUNTEER_ROLE_UPDATED' : 'VOLUNTEER_ROLE_CREATED', actor: admin?.username || 'admin', details: row.title.slice(0, 200), ip: clientIp(req) });
  return ok({ message: row.status === 'published' ? 'Saved and published.' : 'Saved.' });
}

export async function DELETE(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return fail('INVALID', 400, { message: 'Missing role.' });
  const { error } = await supabaseAdmin().from('volunteer_opportunities').delete().eq('id', id);
  if (error) return fail('DELETE_FAILED', 500, { message: 'Could not delete.', detail: error.message });
  await logAudit({ action: 'VOLUNTEER_ROLE_DELETED', actor: admin?.username || 'admin', details: id, ip: clientIp(req) });
  return ok({ message: 'Deleted.' });
}
