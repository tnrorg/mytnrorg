import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { ok, fail } from '@/lib/api';
import { fileLink, loadMember, audit } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* A short-lived download link for an issued (or revoked) letter's PDF or JPG.
 *
 *   GET ?format=pdf|jpg  → { url }  — a 2-minute signed link to the private file
 *   GET ?format=layout   → { layout, images } — the stored canonical layout, for
 *                          the on-screen preview, and for drawing the JPG in the
 *                          browser if the server could not rasterise one
 *
 * The storage path never leaves the server; links expire. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req, { params }) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const { id } = await params;
  if (!UUID.test(id)) return fail('NOT_FOUND', 404, { message: 'Letter not found.' });
  const format = new URL(req.url).searchParams.get('format') || 'pdf';
  const sb = supabaseAdmin();
  const { data: l } = await sb.from('endorsement_letters')
    .select('id, member_id, purpose, status, reference_no, layout_snapshot, member_snapshot').eq('id', id).maybeSingle();
  if (!l || !['issued', 'revoked'].includes(l.status)) return fail('NOT_ISSUED', 404, { message: 'Files exist only for issued letters.' });
  if (format === 'layout') return ok({ layout: l.layout_snapshot?.layout || null, images: l.layout_snapshot?.images || {}, revoked: l.status === 'revoked' });
  if (!['pdf', 'jpg'].includes(format)) return fail('BAD_FORMAT', 400, { message: 'Format must be pdf or jpg.' });
  const member = await loadMember(sb, l.member_id);
  const url = await fileLink(sb, l, member, format);
  if (!url) return fail('NO_FILE', 404, { message: format === 'jpg' ? 'No stored JPG — render it from the layout.' : 'File unavailable.', fallback: format === 'jpg' ? 'layout' : null });
  await audit(sb, id, 'downloaded', admin, { meta: { format } });
  return ok({ url });
}
