import { supabaseAdmin } from '@/lib/supabaseServer';
import { verifyMemberToken } from '@/lib/membership/auth';
import { clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import { FEED_TYPES, contentIsPublic, digest } from '@/lib/engagement';

export const dynamic = 'force-dynamic';

/* Like or unlike a news post, success story or opportunity.
 *
 *   POST { type, id, liked: true | false, key }  →  { liked, likes }
 *
 * ANYONE MAY LIKE — signed in or not — the same rule TNR's opinion likes
 * already follow (/api/public/opinions/like, which the feed uses for opinions).
 *
 *   Signed-in member  → recorded by member id (the token is verified, not
 *                       trusted; an invalid one is treated as a visitor).
 *   Visitor           → recorded by a keyed hash of a random key their browser
 *                       keeps. The raw key is never stored, so a visitor's
 *                       like counts but can never be traced to anyone.
 *
 * One like each, enforced by the database (a unique index per identity), so a
 * double tap or a retried request can never count twice. It SETS the state
 * rather than toggling it, for the same reason.
 *
 * Visitors are limited to 30 likes an hour per connection, so a script
 * cannot inflate a count. Members get 120 an hour.
 */
const ANON_HOURLY_CAP = 30;
const MEMBER_HOURLY_CAP = 120;

export async function POST(req) {
  const b = await readJson(req);
  const type = String(b?.type || '');
  const id = String(b?.id || '').toLowerCase();
  const want = b?.liked !== false;
  if (!FEED_TYPES.includes(type)) return fail('INVALID', 400, { message: 'This item cannot be liked here.' });

  const h = req.headers.get('authorization') || '';
  const claim = h.startsWith('Bearer ') ? verifyMemberToken(h.slice(7)) : null;
  const memberId = claim?.sub || null;
  const rawKey = String(b?.key || '').trim();
  if (!memberId && rawKey.length < 8) return fail('INVALID', 400, { message: 'Could not identify this browser.' });

  const sb = supabaseAdmin();
  const item = await contentIsPublic(sb, type, id);
  if (!item) return fail('NOT_FOUND', 404, { message: 'This post is no longer available.' });

  const ident = memberId ? { member_id: memberId, anon_key: null } : { member_id: null, anon_key: digest(`like:${rawKey}`) };
  const mine = (q) => (memberId
    ? q.eq('content_type', type).eq('content_id', id).eq('member_id', memberId)
    : q.eq('content_type', type).eq('content_id', id).eq('anon_key', ident.anon_key));

  if (!want) {
    const { error } = await mine(sb.from('feed_reactions').delete());
    if (error) return fail('LIKE_FAILED', 500, { message: 'Could not update your like.' });
  } else {
    const ip = clientIp(req);
    const ipHash = ip ? digest(`ip:${ip}`) : null;
    const since = new Date(Date.now() - 3600e3).toISOString();
    const { count } = memberId
      ? await sb.from('feed_reactions').select('id', { count: 'exact', head: true }).eq('member_id', memberId).gte('created_at', since)
      : ipHash
        ? await sb.from('feed_reactions').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).is('member_id', null).gte('created_at', since)
        : { count: 0 };
    if ((count || 0) >= (memberId ? MEMBER_HOURLY_CAP : ANON_HOURLY_CAP))
      return fail('RATE_LIMIT', 429, { message: 'That is a lot of likes at once. Please try again a little later.' });

    const { error } = await sb.from('feed_reactions')
      .insert({ content_type: type, content_id: id, ...ident, ip_hash: ipHash });
    // 23505 = already liked by this person: the state asked for is already true.
    if (error && error.code !== '23505' && !/duplicate key/i.test(error.message || '')) {
      return fail('LIKE_FAILED', 500, {
        message: /feed_reactions/i.test(error.message || '')
          ? 'Likes are not set up yet. Run migration_feed_engagement.sql in Supabase.'
          : 'Could not update your like.',
      });
    }
  }

  const { count: likes } = await sb.from('feed_reactions').select('id', { count: 'exact', head: true })
    .eq('content_type', type).eq('content_id', id);
  return ok({ liked: want, likes: likes || 0 });
}
