import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok, fail } from '@/lib/api';
import { clientIp } from '@/lib/audit';
import { verifyToken, verifyLimited } from '@/lib/endorsementsServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Public verification of an issued TNR letter by the token in its QR code.
 *
 *   GET ?token=…  → { found, status: Valid | Revoked | Not Found, … }
 *
 * Only the token works — not the reference number. References are sequential
 * (TNR/CEC/END/2026/0001, 0002 …), so accepting them would let anyone walk the
 * series and list every member who received a letter. The token is 192 random
 * bits, stored only as a hash. Rate-limited per IP. Returns no member details
 * beyond the name printed on the letter (and not even that if the letter was
 * marked to hide it), and never a file or storage URL. */
export async function GET(req) {
  const ip = clientIp(req) || 'unknown';
  if (verifyLimited(ip)) return fail('RATE_LIMIT', 429, { message: 'Too many verification attempts. Please wait a minute and try again.' });
  const token = new URL(req.url).searchParams.get('token') || '';
  const out = await verifyToken(supabaseAdmin(), token);
  return ok(out, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
