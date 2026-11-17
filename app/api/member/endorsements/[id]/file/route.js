import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { ok, fail } from '@/lib/api';
import { fileLink, loadMember, audit } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Download or preview one of the member's own letters.
 *   ?format=pdf|jpg  → { url } a 2-minute signed link to the private file
 *   ?format=layout   → { layout, images } the stored canonical layout, used for
 *                      the in-page preview and, if the server stored no JPG,
 *                      to draw it in the browser
 * The letter must belong to the signed-in member and be issued or revoked —
 * another member's id returns the same "not found" as a missing one. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req, { params }) {
  const { member, res } = await requireMember(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Document not found.' });
  const format = new URL(req.url).searchParams.get('format') || 'pdf';
  const sb = supabaseAdmin();
  const { data: l } = await sb.from('endorsement_letters')
    .select('id, member_id, purpose, status, reference_no, layout_snapshot')
    .eq('id', id).eq('member_id', member.id).maybeSingle();
  if (!l || !['issued', 'revoked'].includes(l.status)) return fail('NOT_FOUND', 404, { message: 'Document not found.' });
  if (format === 'layout') return ok({ layout: l.layout_snapshot?.layout || null, images: l.layout_snapshot?.images || {}, revoked: l.status === 'revoked' });
  if (!['pdf', 'jpg'].includes(format)) return fail('BAD_FORMAT', 400, { message: 'Format must be pdf or jpg.' });
  // A revoked letter can still be looked at here, but not downloaded again:
  // a fresh copy of a withdrawn letter would only be presented as valid.
  if (l.status === 'revoked') return fail('REVOKED', 410, { message: 'This letter has been revoked and can no longer be downloaded.' });
  const m = await loadMember(sb, member.id);
  const url = await fileLink(sb, l, m, format);
  if (!url) return fail('NO_FILE', 404, { message: 'File unavailable.', fallback: format === 'jpg' ? 'layout' : null });
  await audit(sb, id, 'member_downloaded', null, { meta: { format } });
  return ok({ url, revoked: l.status === 'revoked' });
}
