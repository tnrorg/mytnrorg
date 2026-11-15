import { supabaseAdmin } from '@/lib/supabaseServer';
import { verifyMemberToken } from '@/lib/membership/auth';
import { ok, fail, readJson } from '@/lib/api';
import { ALL_TYPES, SHARE_CHANNELS, contentIsPublic, digest } from '@/lib/engagement';

export const dynamic = 'force-dynamic';

/* Record a share action.
 *
 *   POST { type, id, channel, key }  →  { shares }
 *
 * Called only after the person actually did something: chose WhatsApp or
 * Facebook (the share window opened), copied the link, or completed the
 * phone's own share sheet (a cancelled sheet is not recorded). It records
 * that a share was STARTED here — never that anyone received or read it, and
 * the feed's wording ("shares") claims no more than that.
 *
 * Anyone may share, signed in or not. The person is identified only by a
 * keyed hash of their member id or of a random key their browser keeps, and
 * the same person sharing the same way on the same day counts once.
 */
const hits = new Map();          // per-instance flood guard: 30 a minute per address
function flooded(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 60e3);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 30;
}

export async function POST(req) {
  if (flooded(req)) return fail('RATE_LIMIT', 429, { message: 'Too many requests.' });
  const b = await readJson(req);
  const type = String(b?.type || ''), id = String(b?.id || '').toLowerCase();
  const channel = String(b?.channel || '');
  if (!ALL_TYPES.includes(type) || !SHARE_CHANNELS.includes(channel)) return fail('INVALID', 400, { message: 'Invalid share.' });

  const h = req.headers.get('authorization') || '';
  const claim = h.startsWith('Bearer ') ? verifyMemberToken(h.slice(7)) : null;
  const key = String(b?.key || '').trim();
  if (!claim?.sub && key.length < 8) return fail('INVALID', 400, { message: 'Invalid share.' });
  const actor = digest(claim?.sub ? `m:${claim.sub}` : `k:${key}`);

  const sb = supabaseAdmin();
  if (!(await contentIsPublic(sb, type, id))) return fail('NOT_FOUND', 404, { message: 'This post is no longer available.' });

  await sb.from('feed_shares').upsert(
    { content_type: type, content_id: id, channel, actor_hash: actor },
    { onConflict: 'content_type,content_id,channel,actor_hash,day', ignoreDuplicates: true });

  const { count } = await sb.from('feed_shares').select('id', { count: 'exact', head: true })
    .eq('content_type', type).eq('content_id', id);
  return ok({ shares: count || 0 });
}
