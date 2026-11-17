import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { logAudit, clientIp } from '@/lib/audit';
import { PURPOSES, EDITABLE, STATUSES, composeLetter, validateLetter } from '@/lib/endorsements';
import { audit, loadMember, loadSignatory, activeTemplate, issueLetter, signatureSource } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 60;

/* One endorsement letter.
 *
 *   GET     the letter, its member, signatory, files, audit trail, the checks,
 *           and what the signed-in admin may do with it
 *   PATCH   edit a draft (or a rejected letter, which returns it to draft)
 *   POST    { action, note }
 *             submit    draft/rejected → pending_approval   (checks must pass)
 *             withdraw  pending_approval → draft            (submitter or super admin)
 *             approve   pending_approval → approved → issued
 *                       ONLY the letter's own signatory, signed in as the admin
 *                       account linked to it, and never the author or the
 *                       submitter. Approval applies their signature, allocates
 *                       the reference, renders and stores the files and
 *                       notifies the member — see lib/endorsementsServer.js.
 *             reject    pending_approval → rejected   (signatory or super admin; note required)
 *             issue     approved → issued  (retry after a failed issuance)
 *             revoke    issued → revoked   (super admin; reason required)
 *             reissue   issued → a NEW draft linked to this one; when that is
 *                       issued, this one is revoked as "Replaced by …"
 *   DELETE  a draft or rejected letter that never received a reference
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const txt = (v, max) => { const s = String(v ?? '').replace(/\r\n/g, '\n').trim(); return s ? s.slice(0, max) : null; };
const line = (v, max) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return s ? s.slice(0, max) : null; };

async function loadAll(sb, id) {
  const { data: letter, error } = await sb.from('endorsement_letters').select('*').eq('id', id).maybeSingle();
  if (error || !letter) return { error: error || { message: 'not found' } };
  const [member, signatory, files, log] = await Promise.all([
    loadMember(sb, letter.member_id),
    loadSignatory(sb, letter.signatory_id),
    sb.from('endorsement_files').select('format, bytes, content_hash, generated_at').eq('letter_id', id),
    sb.from('endorsement_audit').select('action, from_status, to_status, admin_name, meta, created_at').eq('letter_id', id)
      .order('created_at', { ascending: false }).limit(200),
  ]);
  return { letter, member, signatory, files: files.data || [], log: log.data || [] };
}

function permissions(admin, l, signatory) {
  const sup = isSuperAdmin(admin);
  const me = admin?.sub || null;
  const isSignatory = !!(signatory?.active && signatory.admin_user_id && me && signatory.admin_user_id === me);
  const author = !!me && (l.created_by === me || l.submitted_by === me);
  return {
    canEdit: EDITABLE.includes(l.status),
    canSubmit: EDITABLE.includes(l.status),
    canDelete: EDITABLE.includes(l.status) && !l.reference_no,
    canWithdraw: l.status === 'pending_approval' && (sup || (me && l.submitted_by === me)),
    canApprove: l.status === 'pending_approval' && isSignatory && !author,
    approveBlockedReason: l.status !== 'pending_approval' ? null
      : !signatory?.admin_user_id ? 'The chosen signatory is not linked to an admin account yet (super admin: Templates & Signatories).'
      : !isSignatory ? `Only ${signatory.display_name}, signed in to their own linked account, can approve this letter.`
      : author ? 'You prepared or submitted this letter, so you cannot also approve it.' : null,
    canReject: l.status === 'pending_approval' && (isSignatory || sup),
    canIssue: l.status === 'approved' && (isSignatory || sup),
    canRevoke: l.status === 'issued' && sup,
    canReissue: l.status === 'issued',
    isSuper: sup,
  };
}

export async function GET(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const sb = supabaseAdmin();
  const r = await loadAll(sb, id);
  if (r.error) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const { layout_snapshot, verify_token_hash, ...letter } = r.letter;
  return ok({
    letter, member: r.member, signatory: r.signatory, files: r.files, log: r.log,
    check: validateLetter(r.letter, r.member),
    me: permissions(admin, r.letter, r.signatory),
    signatureSource: r.signatory ? await signatureSource(sb, r.signatory) : null,
  });
}

export async function PATCH(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const sb = supabaseAdmin();
  const b = await readJson(req);
  const r = await loadAll(sb, id);
  if (r.error) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const l = r.letter;
  if (!EDITABLE.includes(l.status)) {
    return fail('LOCKED', 409, { message: l.status === 'pending_approval'
      ? 'This letter is awaiting approval. Withdraw it to make changes.'
      : 'This letter can no longer be edited. Issued letters are corrected by reissuing.' });
  }

  const patch = {};
  if ('purpose' in b) { if (!PURPOSES[b.purpose]) return fail('BAD_PURPOSE', 400, { message: 'Unknown purpose.' }); patch.purpose = b.purpose; }
  if ('recipient_org' in b) patch.recipient_org = line(b.recipient_org, 200);
  if ('opportunity' in b) patch.opportunity = line(b.opportunity, 300);
  if ('father_name' in b) patch.father_name = line(b.father_name, 120);
  if ('father_relation' in b) patch.father_relation = ['son', 'daughter'].includes(b.father_relation) ? b.father_relation : null;
  if ('father_verification' in b) patch.father_verification = line(b.father_verification, 300);
  if ('contribution_details' in b) patch.contribution_details = line(b.contribution_details, 600);
  if ('contribution_evidence' in b) patch.contribution_evidence = line(b.contribution_evidence, 600);
  if ('request_basis' in b) patch.request_basis = b.request_basis === 'member_request' ? 'member_request' : 'organizational';
  if ('request_note' in b) patch.request_note = line(b.request_note, 400);
  if ('internal_notes' in b) patch.internal_notes = txt(b.internal_notes, 3000);
  if ('show_name_on_verify' in b) patch.show_name_on_verify = b.show_name_on_verify !== false;
  if ('issue_date' in b) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.issue_date || ''))) return fail('BAD_DATE', 400, { message: 'Issue date must be a date.' });
    const d = new Date(`${b.issue_date}T00:00:00Z`);
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    if (d < new Date(today.getTime() - 31 * 864e5) || d > new Date(today.getTime() + 60 * 864e5)) {
      return fail('BAD_DATE', 400, { message: 'The issue date must be within the last month or the next two months.' });
    }
    patch.issue_date = b.issue_date;
  }
  if ('signatory_id' in b) {
    const s = await loadSignatory(sb, String(b.signatory_id || ''));
    if (!s?.active) return fail('BAD_SIGNATORY', 400, { message: 'Choose an active signatory.' });
    patch.signatory_id = s.id;
  }

  // Text: composed from the template unless an editor has taken it over.
  const next = { ...l, ...patch };
  const purposeChanged = 'purpose' in patch && patch.purpose !== l.purpose;
  let tpl = null;
  if (purposeChanged) {
    tpl = await activeTemplate(sb, next.purpose);
    patch.template_id = tpl.id || null; patch.template_version = tpl.version || null;
  }
  if (b.body_edited === true) {
    patch.body_edited = true;
    if ('subject' in b) patch.subject = line(b.subject, 300) || '';
    if ('body' in b) patch.body = txt(b.body, 6000) || '';
  } else if (b.body_edited === false || !l.body_edited || purposeChanged) {
    tpl = tpl || (l.template_id ? (await sb.from('endorsement_templates').select('*').eq('id', l.template_id).maybeSingle()).data : null)
      || await activeTemplate(sb, next.purpose);
    const { subject, body } = composeLetter(tpl, r.member || {}, next);
    patch.subject = subject; patch.body = body; patch.body_edited = false;
  }

  if (l.status === 'rejected') patch.status = 'draft';
  const { error } = await sb.from('endorsement_letters').update(patch).eq('id', id);
  if (error) return fail('SAVE_FAILED', 400, { message: error.message });
  await audit(sb, id, 'edited', admin, { from: l.status, to: patch.status || l.status, meta: { fields: Object.keys(patch).filter(k => !['subject', 'body'].includes(k)) } });

  const after = await loadAll(sb, id);
  const { layout_snapshot, verify_token_hash, ...letter } = after.letter;
  return ok({ letter, member: after.member, signatory: after.signatory, files: after.files, log: after.log,
    check: validateLetter(after.letter, after.member), me: permissions(admin, after.letter, after.signatory), message: 'Saved.' });
}

export async function POST(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const sb = supabaseAdmin();
  const b = await readJson(req);
  const action = String(b.action || '');
  const note = String(b.note || '').trim().slice(0, 1000) || null;
  const r = await loadAll(sb, id);
  if (r.error) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const l = r.letter;
  const me = permissions(admin, l, r.signatory);
  const who = admin.username || 'admin';
  const now = new Date().toISOString();
  const wrong = () => fail('WRONG_STATUS', 409, { message: `This letter is ${STATUSES[l.status]?.label.toLowerCase()}; that action does not apply.` });

  let message = '';
  if (action === 'submit') {
    if (!me.canSubmit) return wrong();
    const v = validateLetter(l, r.member);
    if (!v.ok) return fail('INVALID', 422, { message: 'Fix these before submitting:', errors: v.errors });
    const { error } = await sb.from('endorsement_letters').update({
      status: 'pending_approval', submitted_by: admin.sub || null, submitted_by_name: who, submitted_at: now, review_note: null,
    }).eq('id', id).in('status', EDITABLE);
    if (error) return fail('FAILED', 400, { message: error.message });
    await audit(sb, id, 'submitted', admin, { from: l.status, to: 'pending_approval', meta: { note } });
    message = `Submitted. ${r.signatory?.display_name || 'The signatory'} must approve it before it is issued.`;
  } else if (action === 'withdraw') {
    if (!me.canWithdraw) return l.status === 'pending_approval' ? fail('FORBIDDEN', 403, { message: 'Only the administrator who submitted it, or a super admin, can withdraw it.' }) : wrong();
    const { error } = await sb.from('endorsement_letters').update({ status: 'draft' }).eq('id', id).eq('status', 'pending_approval');
    if (error) return fail('FAILED', 400, { message: error.message });
    await audit(sb, id, 'withdrawn', admin, { from: 'pending_approval', to: 'draft', meta: { note } });
    message = 'Withdrawn to draft.';
  } else if (action === 'approve') {
    if (l.status !== 'pending_approval') return wrong();
    if (!me.canApprove) return fail('NOT_SIGNATORY', 403, { message: me.approveBlockedReason || 'You cannot approve this letter.' });
    const v = validateLetter(l, r.member);
    if (!v.ok) return fail('INVALID', 422, { message: 'This letter no longer passes the checks:', errors: v.errors });
    const { data: upd, error } = await sb.from('endorsement_letters').update({
      status: 'approved', approved_by: admin.sub, approved_by_name: r.signatory.display_name,
      approved_at: now, reviewed_by: admin.sub, reviewed_by_name: who, reviewed_at: now, review_note: note,
    }).eq('id', id).eq('status', 'pending_approval').select('id');
    if (error) return fail('FAILED', 400, { message: error.message });
    if (!upd?.length) return fail('CONFLICT', 409, { message: 'This letter changed while you were reviewing it. Reload.' });
    await audit(sb, id, 'approved', admin, { from: 'pending_approval', to: 'approved', meta: { signatory: r.signatory.display_name, note } });
    const out = await issueLetter(sb, id, admin);
    if (!out.ok) return fail('ISSUE_FAILED', out.status || 500, { message: `Approved, but ${out.message}`, errors: out.errors });
    await logAudit({ action: 'ENDORSEMENT_ISSUED', actor: who, details: `${out.letter.reference_no} for ${r.member?.membership_id}`, ip: clientIp(req) });
    message = `Approved and issued as ${out.letter.reference_no}. The member has been notified.`;
  } else if (action === 'issue') {
    if (!me.canIssue) return l.status === 'approved' ? fail('FORBIDDEN', 403, { message: 'Only the signatory or a super admin can retry issuance.' }) : wrong();
    const out = await issueLetter(sb, id, admin);
    if (!out.ok) return fail('ISSUE_FAILED', out.status || 500, { message: out.message, errors: out.errors });
    message = out.already ? `Already issued as ${out.letter.reference_no}.` : `Issued as ${out.letter.reference_no}.`;
  } else if (action === 'reject') {
    if (!me.canReject) return l.status === 'pending_approval' ? fail('FORBIDDEN', 403, { message: 'Only the signatory or a super admin can reject this letter.' }) : wrong();
    if (!note) return fail('NOTE_REQUIRED', 400, { message: 'Say why it is being rejected, so it can be corrected.' });
    const { error } = await sb.from('endorsement_letters').update({
      status: 'rejected', reviewed_by: admin.sub || null, reviewed_by_name: who, reviewed_at: now, review_note: note,
    }).eq('id', id).eq('status', 'pending_approval');
    if (error) return fail('FAILED', 400, { message: error.message });
    await audit(sb, id, 'rejected', admin, { from: 'pending_approval', to: 'rejected', meta: { note } });
    message = 'Rejected and returned with your note.';
  } else if (action === 'revoke') {
    if (l.status !== 'issued') return wrong();
    if (!me.canRevoke) return fail('FORBIDDEN', 403, { message: 'Only a super admin can revoke an issued letter.' });
    if (!note || note.length < 5) return fail('NOTE_REQUIRED', 400, { message: 'Give the reason for revocation. It is shown when the letter is verified.' });
    const { error } = await sb.from('endorsement_letters').update({
      status: 'revoked', revoked_at: now, revoked_by_name: who, revocation_reason: note,
    }).eq('id', id).eq('status', 'issued');
    if (error) return fail('FAILED', 400, { message: error.message });
    await audit(sb, id, 'revoked', admin, { from: 'issued', to: 'revoked', meta: { reason: note } });
    await logAudit({ action: 'ENDORSEMENT_REVOKED', actor: who, details: `${l.reference_no}: ${note}`.slice(0, 200), ip: clientIp(req) });
    message = `Revoked. ${l.reference_no} now verifies as revoked.`;
  } else if (action === 'reissue') {
    if (!me.canReissue) return wrong();
    const member = r.member;
    if (!member?.eligible) return fail('INELIGIBLE', 409, { message: 'The member is no longer in good standing, so a corrected letter cannot be issued.' });
    const copy = {
      member_id: l.member_id, purpose: l.purpose, template_id: l.template_id, template_version: l.template_version,
      recipient_org: l.recipient_org, opportunity: l.opportunity, subject: l.subject, body: l.body, body_edited: l.body_edited,
      father_name: l.father_name, father_relation: l.father_relation, father_verification: l.father_verification,
      contribution_details: l.contribution_details, contribution_evidence: l.contribution_evidence,
      request_basis: l.request_basis, request_note: l.request_note, show_name_on_verify: l.show_name_on_verify,
      issue_date: new Date().toISOString().slice(0, 10), signatory_id: l.signatory_id, reissue_of: l.id,
      internal_notes: `Correction of ${l.reference_no}.${note ? ` ${note}` : ''}`,
      created_by: admin.sub || null, created_by_name: who,
    };
    const { data, error } = await sb.from('endorsement_letters').insert(copy).select('id').single();
    if (error) return fail('FAILED', 400, { message: error.message });
    await audit(sb, data.id, 'created', admin, { to: 'draft', meta: { reissue_of: l.reference_no, note } });
    await audit(sb, id, 'reissue_started', admin, { meta: { draft: data.id, note } });
    return ok({ id: data.id, message: `Correction draft created. When it is issued, ${l.reference_no} will be revoked as replaced.` });
  } else {
    return fail('BAD_ACTION', 400, { message: 'Unknown action.' });
  }

  const after = await loadAll(sb, id);
  const { layout_snapshot, verify_token_hash, ...letter } = after.letter;
  return ok({ letter, member: after.member, signatory: after.signatory, files: after.files, log: after.log,
    check: validateLetter(after.letter, after.member), me: permissions(admin, after.letter, after.signatory), message });
}

export async function DELETE(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const sb = supabaseAdmin();
  const { data: l } = await sb.from('endorsement_letters').select('id, status, reference_no').eq('id', id).maybeSingle();
  if (!l) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  if (!EDITABLE.includes(l.status) || l.reference_no) return fail('LOCKED', 409, { message: 'Only an unissued draft or rejected letter can be deleted.' });
  const { error } = await sb.from('endorsement_letters').delete().eq('id', id);
  if (error) return fail('FAILED', 400, { message: error.message });
  await audit(sb, null, 'draft_deleted', admin, { from: l.status, meta: { letter_id: id } });
  return ok({ message: 'Draft deleted.' });
}
