import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { ok } from '@/lib/api';
import { DEFAULT_TEMPLATES, PURPOSES } from '@/lib/endorsements';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* The signed-in member's own letters — issued and revoked only.
 *
 * Drafts, letters under review and rejected drafts are never shown: a member
 * learns of a letter when TNR has issued it. Only this member's rows are
 * selected (member_id = the verified session), and nothing internal — notes,
 * evidence, reviewer names — is returned. */
export async function GET(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const sb = supabaseAdmin();
  const { data, error } = await sb.from('endorsement_letters')
    .select('id, purpose, status, reference_no, issue_date, issued_at, recipient_org, revoked_at, revocation_reason, signatory_snapshot, template_id, replaced_by')
    .eq('member_id', member.id).in('status', ['issued', 'revoked'])
    .order('issued_at', { ascending: false });
  if (error) return ok({ letters: [], available: false });
  const ids = (data || []).map(l => l.id);
  const { data: files } = ids.length ? await sb.from('endorsement_files').select('letter_id, format').in('letter_id', ids) : { data: [] };
  const tids = [...new Set((data || []).map(l => l.template_id).filter(Boolean))];
  const { data: tpls } = tids.length ? await sb.from('endorsement_templates').select('id, title').in('id', tids) : { data: [] };
  const tt = new Map((tpls || []).map(t => [t.id, t.title]));
  return ok({
    available: true,
    letters: (data || []).map(l => ({
      id: l.id,
      title: tt.get(l.template_id) || DEFAULT_TEMPLATES[l.purpose]?.title || 'Official Letter',
      purpose: PURPOSES[l.purpose]?.label || l.purpose,
      status: l.status,
      reference_no: l.reference_no,
      issue_date: l.issue_date,
      recipient_org: l.recipient_org,
      revoked_at: l.revoked_at,
      revocation_reason: l.status === 'revoked' ? l.revocation_reason : null,
      signatory: l.signatory_snapshot ? `${l.signatory_snapshot.display_name}, ${l.signatory_snapshot.title}` : null,
      formats: (files || []).filter(f => f.letter_id === l.id).map(f => f.format),
    })),
  });
}
