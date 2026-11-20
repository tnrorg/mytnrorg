import { ok, fail, readJson } from '@/lib/api';
import { requireUcCoordinator, villageInUc, membersOf } from '@/lib/ucOfficeServer';
import { cleanNomination, APPROVED_STATUSES } from '@/lib/ucOffice';

export const dynamic = 'force-dynamic';

/* Village Focal Person nominations by the UC Coordinator.
 *
 * A coordinator NOMINATES; nothing here grants any access. Only a Super Admin
 * decision (Admin → UC Management → VFP Approvals) creates an appointment.
 *
 *   GET  ?uc&village&q   eligible members of that village
 *   POST action: nominate | revoke_request | respond | withdraw */

export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const g = await requireUcCoordinator(req, p.get('uc')); if (g.res) return g.res;
  const village = await villageInUc(g.sb, g.office.union_council_id, p.get('village'));
  if (!village) return fail('FORBIDDEN', 403, { message: 'That village is not in your Union Council.' });
  const { data: busy } = await g.sb.from('vfp_appointments').select('member_id').eq('status', 'active');
  const taken = new Set((busy || []).map(b => b.member_id));
  const q = String(p.get('q') || '').trim().toLowerCase();
  const rows = (await membersOf(g.sb, { villageId: village.id }))
    .filter(m => !taken.has(m.id))
    .filter(m => !q || `${m.full_name} ${m.membership_id}`.toLowerCase().includes(q))
    .slice(0, 20)
    .map(m => ({ id: m.id, full_name: m.full_name, membership_id: m.membership_id, photo_url: m.photo_url,
      education_level: m.education_level, profession: m.profession === 'Other' ? m.profession_other : m.profession }));
  return ok({ members: rows });
}

export async function POST(req) {
  const b = await readJson(req);
  const g = await requireUcCoordinator(req, b.uc); if (g.res) return g.res;
  const { sb, office, member } = g;
  const ucId = office.union_council_id;

  if (b.action === 'withdraw' || b.action === 'respond') {
    const { data: n } = await sb.from('vfp_nominations').select('*').eq('id', b.id || '').eq('union_council_id', ucId).maybeSingle();
    if (!n) return fail('NOT_FOUND', 404, { message: 'Nomination not found.' });
    if (!['pending', 'clarification'].includes(n.status)) return fail('INVALID', 409, { message: 'This nomination has already been decided.' });
    if (b.action === 'withdraw') {
      await sb.from('vfp_nominations').update({ status: 'withdrawn', updated_at: new Date().toISOString() }).eq('id', n.id);
      return ok({ message: 'Nomination withdrawn.' });
    }
    if (n.status !== 'clarification') return fail('INVALID', 409, { message: 'No clarification was requested.' });
    const { row, errors } = cleanNomination(b);
    if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });
    await sb.from('vfp_nominations').update({ ...row, status: 'pending', updated_at: new Date().toISOString() }).eq('id', n.id);
    return ok({ message: 'Clarification sent. The nomination is back with the Super Admin.' });
  }

  const village = await villageInUc(sb, ucId, b.village_id);
  if (!village) return fail('FORBIDDEN', 403, { message: 'That village is not in your Union Council.' });
  const { data: cur } = await sb.from('vfp_appointments').select('id, member_id').eq('village_id', village.id).eq('status', 'active').maybeSingle();
  const { row, errors } = cleanNomination(b);
  if (Object.keys(errors).length) return fail('INVALID', 400, { errors, message: Object.values(errors)[0] });

  let insert;
  if (b.action === 'revoke_request') {
    if (!cur) return fail('INVALID', 400, { message: 'This village has no active Village Focal Person.' });
    insert = { kind: 'revocation', member_id: cur.member_id, replaces_appointment_id: cur.id };
  } else if (b.action === 'nominate') {
    const { data: m } = await sb.from('membership_members').select('id, status, village_id, deleted_at').eq('id', b.member_id || '').maybeSingle();
    // Eligibility, from the record — not from what the form says.
    if (!m || m.deleted_at || !APPROVED_STATUSES.includes(m.status))
      return fail('INVALID', 400, { message: 'Only an approved, active member can be nominated.' });
    if (m.village_id !== village.id) return fail('INVALID', 400, { message: `This member is not registered in ${village.name}.` });
    if (cur && cur.member_id === m.id) return fail('INVALID', 400, { message: 'This member is already the Village Focal Person here.' });
    if (cur && !b.replace) return fail('HAS_VFP', 409, { message: `${village.name} already has an active Village Focal Person. Choose "Request replacement" instead.` });
    insert = { kind: cur ? 'replacement' : 'appointment', member_id: m.id, replaces_appointment_id: cur?.id || null };
  } else {
    return fail('INVALID', 400, { message: 'Unknown action.' });
  }

  const { error } = await sb.from('vfp_nominations').insert({ ...insert, ...row, union_council_id: ucId, village_id: village.id, nominated_by: member.id });
  if (error) {
    const dup = /uq_vfp_nom_open|duplicate/i.test(error.message);
    return fail(dup ? 'OPEN_NOMINATION' : 'SAVE_FAILED', dup ? 409 : 500,
      { message: dup ? `${village.name} already has a request waiting for the Super Admin.` : 'Could not submit the nomination.' });
  }
  return ok({ message: 'Submitted for Super Admin approval. Nothing changes until it is approved.' });
}
