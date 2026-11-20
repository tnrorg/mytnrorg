import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { notifyMember, notifyMembers } from '@/lib/notify';
import { decideError, cleanNomination, NOMINATION_KINDS, APPROVED_STATUSES, VFP_TITLE } from '@/lib/ucOffice';
import { namesOf, villageInUc, coordinatorIds } from '@/lib/ucOfficeServer';

export const dynamic = 'force-dynamic';

/* Village Focal Person approvals.
 *
 *   GET   the approval queue across every council (pending + clarification).
 *   POST  { id, decision: approve|reject|clarify, note }  — SUPER ADMIN ONLY.
 *         The decision runs inside tnr_vfp_decide: one transaction that
 *         re-checks the member, the village, and the one-VFP-per-village rule,
 *         and for a replacement ends the old appointment in the same step.
 *   POST  { action: 'nominate', ... }  an admin may nominate too; a Super
 *         Admin still has to approve it.
 *   POST  { action: 'revoke', appointment_id, reason }  — SUPER ADMIN ONLY. */

export async function GET(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('vfp_nominations').select('*').in('status', ['pending', 'clarification']).order('created_at');
  if (error) return ok({ queue: [], isSuper: isSuperAdmin(admin) });
  const rows = data || [];
  const people = await namesOf(sb, [...rows.map(r => r.member_id), ...rows.map(r => r.nominated_by)]);
  const [{ data: ucs }, { data: vs }, { data: active }, { data: history }] = await Promise.all([
    sb.from('membership_union_councils').select('id, name'),
    sb.from('membership_villages').select('id, name'),
    sb.from('vfp_appointments').select('village_id, member_id, appointed_at').eq('status', 'active'),
    rows.length ? sb.from('vfp_nominations').select('id, village_id, member_id, status, kind, created_at, review_note')
      .in('village_id', rows.map(r => r.village_id)).order('created_at', { ascending: false }) : { data: [] },
  ]);
  const cur = await namesOf(sb, (active || []).map(a => a.member_id));
  const uName = Object.fromEntries((ucs || []).map(u => [u.id, u.name]));
  const vName = Object.fromEntries((vs || []).map(v => [v.id, v.name]));
  return ok({
    isSuper: isSuperAdmin(admin),
    queue: rows.map(r => {
      const now = (active || []).find(a => a.village_id === r.village_id);
      return {
        ...r, union_council: uName[r.union_council_id] || '', village: vName[r.village_id] || '',
        kind_label: NOMINATION_KINDS[r.kind], member: people[r.member_id] || null,
        nominator: r.nominated_by ? people[r.nominated_by]?.full_name || '—' : `${r.nominated_by_admin} (Admin)`,
        current_vfp: now ? { ...cur[now.member_id], appointed_at: now.appointed_at } : null,
        prior: (history || []).filter(h => h.village_id === r.village_id && !['pending', 'clarification'].includes(h.status)).slice(0, 5),
      };
    }),
  });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const actor = admin?.username || 'admin';

  // ── An admin's own nomination ──
  if (b.action === 'nominate') {
    const { row, errors } = cleanNomination(b);
    if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
    const village = await villageInUc(sb, b.union_council_id, b.village_id);
    if (!village) return fail('INVALID', 400, { message: 'Choose a village of this Union Council.' });
    const { data: m } = await sb.from('membership_members').select('id, status, village_id, deleted_at').eq('id', b.member_id || '').maybeSingle();
    if (!m || m.deleted_at || !APPROVED_STATUSES.includes(m.status) || m.village_id !== village.id)
      return fail('INVALID', 400, { message: 'Only an approved member registered in this village can be nominated.' });
    const { data: cur } = await sb.from('vfp_appointments').select('id').eq('village_id', village.id).eq('status', 'active').maybeSingle();
    const { error } = await sb.from('vfp_nominations').insert({
      kind: cur ? 'replacement' : 'appointment', replaces_appointment_id: cur?.id || null,
      member_id: m.id, union_council_id: b.union_council_id, village_id: village.id, ...row, nominated_by_admin: actor,
    });
    if (error) return fail('SAVE_FAILED', /uq_vfp_nom_open|duplicate/i.test(error.message) ? 409 : 500,
      { message: /uq_vfp_nom_open|duplicate/i.test(error.message) ? 'This village already has a nomination waiting for a decision.' : 'Could not save the nomination.' });
    await logAudit({ action: 'VFP_NOMINATED', actor, details: `${village.name}: ${m.id}`, ip: clientIp(req) });
    return ok({ message: 'Nomination recorded. A Super Admin must approve it before it takes effect.' });
  }

  if (!isSuperAdmin(admin)) return fail('FORBIDDEN', 403, { message: 'Only a Super Admin can decide Village Focal Person appointments.' });

  // ── Direct revocation by a Super Admin ──
  if (b.action === 'revoke') {
    const reason = String(b.reason || '').trim().slice(0, 500);
    if (!reason) return fail('INVALID', 400, { message: 'Write the reason for revoking.' });
    const { data: a } = await sb.from('vfp_appointments').select('*').eq('id', b.appointment_id || '').eq('status', 'active').maybeSingle();
    if (!a) return fail('NOT_FOUND', 404, { message: 'No active appointment found.' });
    await sb.from('vfp_appointments').update({ status: 'revoked', ended_at: new Date().toISOString(), ended_by: actor, end_reason: reason }).eq('id', a.id).eq('status', 'active');
    await notifyMember({ memberId: a.member_id, category: 'uc_office', title: `Your ${VFP_TITLE} appointment has been revoked`, body: reason, link: '/member/notifications' });
    await notifyMembers(await coordinatorIds(sb, a.union_council_id), { category: 'uc_office', title: `A ${VFP_TITLE} appointment was revoked`, body: reason, link: '/member/uc-office' });
    await logAudit({ action: 'VFP_REVOKED', actor, details: `${a.id}: ${reason}`.slice(0, 200), ip: clientIp(req) });
    return ok({ message: 'Appointment revoked. Village Office access has been removed.' });
  }

  // ── Decide a nomination ──
  if (!['approve', 'reject', 'clarify'].includes(b.decision)) return fail('INVALID', 400, { message: 'Choose approve, reject or request clarification.' });
  const { data: nom } = await sb.from('vfp_nominations').select('*').eq('id', b.id || '').maybeSingle();
  if (!nom) return fail('NOT_FOUND', 404, { message: 'Nomination not found.' });
  const note = String(b.note || '').trim().slice(0, 1000) || null;
  const { data: appointmentId, error } = await sb.rpc('tnr_vfp_decide', { p_nomination: nom.id, p_decision: b.decision, p_actor: actor, p_note: note });
  if (error) {
    const e = decideError(error.message);
    return fail(e?.code || 'DECIDE_FAILED', e ? 409 : 500, { message: e?.message || 'Could not record the decision.', detail: e ? undefined : error.message });
  }

  const { data: v } = await sb.from('membership_villages').select('name').eq('id', nom.village_id).maybeSingle();
  const coords = nom.nominated_by ? [nom.nominated_by] : await coordinatorIds(sb, nom.union_council_id);
  const where = v?.name || 'the village';
  if (b.decision === 'approve') {
    if (nom.kind === 'revocation') {
      await notifyMember({ memberId: nom.member_id, category: 'uc_office', title: `Your ${VFP_TITLE} appointment for ${where} has ended`, body: note, link: '/member/notifications' });
    } else {
      await notifyMember({ memberId: nom.member_id, category: 'uc_office', title: `You are now the ${VFP_TITLE} of ${where}`, body: 'Your Village Office is open in the Member Portal.', link: '/member/village-office' });
      if (nom.kind === 'replacement' && nom.replaces_appointment_id) {
        const { data: old } = await sb.from('vfp_appointments').select('member_id').eq('id', nom.replaces_appointment_id).maybeSingle();
        if (old) await notifyMember({ memberId: old.member_id, category: 'uc_office', title: `Your ${VFP_TITLE} appointment for ${where} has been handed over`, link: '/member/notifications' });
      }
    }
    await notifyMembers(coords, { category: 'uc_office', title: `${NOMINATION_KINDS[nom.kind]} approved — ${where}`, link: '/member/uc-office' });
  } else {
    await notifyMembers(coords, { category: 'uc_office',
      title: b.decision === 'reject' ? `VFP nomination for ${where} was not approved` : `Clarification requested on the VFP nomination for ${where}`,
      body: note, link: '/member/uc-office' });
  }
  await logAudit({ action: `VFP_NOMINATION_${b.decision.toUpperCase()}`, actor, details: `${nom.id} (${nom.kind}) ${where}`.slice(0, 200), ip: clientIp(req) });
  return ok({ appointment_id: appointmentId || null,
    message: b.decision === 'approve' ? (nom.kind === 'revocation' ? 'Revocation approved.' : 'Approved. The Village Office is active now.')
      : b.decision === 'reject' ? 'Nomination rejected.' : 'Clarification requested from the coordinator.' });
}
