import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { notifyMember } from '@/lib/notify';
import { DESIGNATIONS, designationLabel, APPROVED_STATUSES } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Appoint and revoke UC Coordinators. An appointment is a row in
 * uc_coordinator_assignments: the portal reads it on every request, so the
 * member's UC Office appears on their next click and disappears the moment
 * the row is revoked. The member's own account and any other role they hold
 * are untouched — nothing here changes membership_members. */

// GET ?q=  — approved members to appoint (name, membership ID, council).
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const q = String(new URL(req.url).searchParams.get('q') || '').trim().replace(/[%,()]/g, '').slice(0, 60);
  if (q.length < 2) return ok({ members: [] });
  const sb = supabaseAdmin();
  const [byName, byId] = await Promise.all([
    sb.from('membership_members').select('id, full_name, membership_id, union_council, village, union_council_id, status')
      .ilike('full_name', `%${q}%`).is('deleted_at', null).in('status', APPROVED_STATUSES).limit(12),
    sb.from('membership_members').select('id, full_name, membership_id, union_council, village, union_council_id, status')
      .ilike('membership_id', `%${q}%`).is('deleted_at', null).in('status', APPROVED_STATUSES).limit(6),
  ]);
  const seen = new Set();
  const members = [...(byName.data || []), ...(byId.data || [])].filter(m => !seen.has(m.id) && seen.add(m.id));
  return ok({ members });
}

// POST — appoint.
export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  if (!DESIGNATIONS.some(d => d.key === b.designation)) return fail('INVALID', 400, { message: 'Choose a designation.' });
  const { data: uc } = await sb.from('membership_union_councils').select('id, name').eq('id', b.union_council_id || '').maybeSingle();
  if (!uc) return fail('INVALID', 400, { message: 'Choose an official Union Council.' });
  const { data: m } = await sb.from('membership_members').select('id, full_name, status, deleted_at')
    .eq('id', b.member_id || '').maybeSingle();
  if (!m || m.deleted_at || !APPROVED_STATUSES.includes(m.status))
    return fail('INVALID', 400, { message: 'Only an approved, active TNR member can be appointed.' });
  const appointed_on = /^\d{4}-\d{2}-\d{2}$/.test(b.appointed_on || '') ? b.appointed_on : new Date().toISOString().slice(0, 10);
  const expires_on = /^\d{4}-\d{2}-\d{2}$/.test(b.expires_on || '') ? b.expires_on : null;
  if (expires_on && expires_on <= appointed_on) return fail('INVALID', 400, { message: 'The end date must be after the appointment date.' });

  const { data: row, error } = await sb.from('uc_coordinator_assignments').insert({
    member_id: m.id, union_council_id: uc.id, designation: b.designation, appointed_on, expires_on,
    notes: String(b.notes || '').trim().slice(0, 1000), appointed_by: admin?.username || 'admin',
  }).select('id').single();
  if (error) {
    if (/uq_uc_assign_active|duplicate key/i.test(error.message)) return fail('DUPLICATE', 409, { message: `${m.full_name} already holds an active appointment in ${uc.name}.` });
    return fail('SAVE_FAILED', 500, { message: 'Could not save the appointment.', detail: error.message });
  }
  await notifyMember({ memberId: m.id, category: 'uc_office',
    title: `You have been appointed ${designationLabel(b.designation)} — ${uc.name}`,
    body: 'Your UC Office is now open in the Member Portal.', link: '/member/uc-office' });
  await logAudit({ action: 'UC_COORDINATOR_APPOINTED', actor: admin?.username || 'admin', details: `${m.full_name} → ${uc.name} (${b.designation})`, ip: clientIp(req) });
  return ok({ id: row.id, message: `${m.full_name} appointed. Their UC Office is active now.` });
}

// PATCH — revoke an appointment (or change its designation / end date).
export async function PATCH(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const { data: a } = await sb.from('uc_coordinator_assignments').select('*').eq('id', b.id || '').maybeSingle();
  if (!a) return fail('NOT_FOUND', 404, { message: 'Appointment not found.' });
  if (a.status !== 'active') return fail('INVALID', 400, { message: 'This appointment has already ended.' });

  if (b.action === 'revoke') {
    const reason = String(b.reason || '').trim().slice(0, 500);
    if (!reason) return fail('INVALID', 400, { message: 'Write the reason for revoking.' });
    await sb.from('uc_coordinator_assignments').update({ status: 'revoked', ended_at: new Date().toISOString(), ended_by: admin?.username || 'admin', end_reason: reason }).eq('id', a.id);
    await notifyMember({ memberId: a.member_id, category: 'uc_office', title: 'Your UC Coordinator appointment has ended', body: reason, link: '/member/notifications' });
    await logAudit({ action: 'UC_COORDINATOR_REVOKED', actor: admin?.username || 'admin', details: `${a.id}: ${reason}`.slice(0, 200), ip: clientIp(req) });
    return ok({ message: 'Appointment revoked. UC Office access has been removed.' });
  }
  const patch = {};
  if (DESIGNATIONS.some(d => d.key === b.designation)) patch.designation = b.designation;
  if (b.expires_on !== undefined) patch.expires_on = /^\d{4}-\d{2}-\d{2}$/.test(b.expires_on || '') ? b.expires_on : null;
  if (!Object.keys(patch).length) return fail('INVALID', 400, { message: 'Nothing to change.' });
  await sb.from('uc_coordinator_assignments').update(patch).eq('id', a.id);
  await logAudit({ action: 'UC_COORDINATOR_UPDATED', actor: admin?.username || 'admin', details: `${a.id}: ${JSON.stringify(patch)}`.slice(0, 200), ip: clientIp(req) });
  return ok({ message: 'Appointment updated.' });
}
