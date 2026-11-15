import { supabaseAdmin } from '@/lib/supabaseServer';
import { verifyMemberToken } from '@/lib/membership/auth';
import { ok } from '@/lib/api';
import { ALL_TYPES, isUuid, digest } from '@/lib/engagement';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Counts for many feed items at once.
 *
 *   GET /api/public/engagement?items=news:<uuid>,opinion:<uuid>,…
 *
 * → { counts: { "news:<uuid>": { likes, comments, shares }, … },
 *     liked:  ["news:<uuid>", …] }       // what THIS reader has liked
 *
 * One request for every card on the screen, one database call for all the
 * counts. Totals are public (they are on the cards); who liked what is not —
 * `liked` only ever describes the caller: a signed-in member by their verified
 * session, a visitor by the random key their browser keeps (sent in the
 * X-TNR-Like-Key header, never in the URL, and only ever compared as a hash).
 * Only live comments are counted: hidden, deleted, pending and rejected ones
 * are not.
 *
 * Before the migration has been run, the counts come back empty and the feed
 * shows no numbers rather than wrong ones.
 */
const MAX_ITEMS = 60;

export async function GET(req) {
  const raw = String(new URL(req.url).searchParams.get('items') || '');
  const items = [];
  const seen = new Set();
  for (const part of raw.split(',')) {
    const [type, id] = part.split(':');
    if (!ALL_TYPES.includes(type) || !isUuid(id)) continue;
    const key = `${type}:${id.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ type, id: id.toLowerCase(), key });
    if (items.length >= MAX_ITEMS) break;
  }
  if (!items.length) return ok({ counts: {}, liked: [] });

  const sb = supabaseAdmin();
  const counts = {};
  const { data, error } = await sb.rpc('tnr_engagement_counts', {
    p_types: items.map(i => i.type), p_ids: items.map(i => i.id),
  });
  if (!error) {
    for (const r of data || []) {
      counts[`${r.content_type}:${r.content_id}`] = {
        likes: Number(r.likes) || 0, comments: Number(r.comments) || 0, shares: Number(r.shares) || 0,
      };
    }
  }

  /* What THIS reader has liked. A member token is verified, not trusted; an
     invalid one falls back to the browser key, if any. */
  let liked = [];
  const h = req.headers.get('authorization') || '';
  const claim = h.startsWith('Bearer ') ? verifyMemberToken(h.slice(7)) : null;
  const rawKey = String(req.headers.get('x-tnr-like-key') || '').trim();
  const anon = !claim?.sub && rawKey.length >= 8;
  if (claim?.sub || anon) {
    const feedIds = items.filter(i => i.type !== 'opinion').map(i => i.id);
    const opIds = items.filter(i => i.type === 'opinion').map(i => i.id);
    // Same hashes the like endpoints store: opinions hash the bare key (their
    // existing rule), the feed tables hash it with a prefix.
    const who = (q, col, hashed) => (claim?.sub ? q.eq('member_id', claim.sub) : q.eq(col, hashed));
    const [f, o] = await Promise.all([
      feedIds.length
        ? who(sb.from('feed_reactions').select('content_type, content_id'), 'anon_key', anon ? digest(`like:${rawKey}`) : null).in('content_id', feedIds)
        : { data: [] },
      opIds.length
        ? who(sb.from('opinion_likes').select('opinion_id'), 'anon_key', anon ? digest(rawKey) : null).in('opinion_id', opIds)
        : { data: [] },
    ]);
    liked = [
      ...(f.data || []).map(r => `${r.content_type}:${r.content_id}`),
      ...(o.data || []).map(r => `opinion:${r.opinion_id}`),
    ].filter(k => seen.has(k));
  }

  return ok({ counts, liked, available: !error });
}
