import { supabaseAdmin } from '@/lib/supabaseServer';
import { verifyMemberToken } from '@/lib/membership/auth';
import { ok } from '@/lib/api';
import { ALL_TYPES, isUuid } from '@/lib/engagement';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Counts for many feed items at once.
 *
 *   GET /api/public/engagement?items=news:<uuid>,opinion:<uuid>,…
 *
 * → { counts: { "news:<uuid>": { likes, comments, shares }, … },
 *     liked:  ["news:<uuid>", …] }       // only for a signed-in member
 *
 * One request for every card on the screen, one database call for all the
 * counts. Totals are public (they are on the cards); who liked what is not —
 * `liked` only ever describes the caller, and only when their session token
 * verifies. Only live comments are counted: hidden, deleted, pending and
 * rejected ones are not.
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

  /* What THIS member has liked. The token is verified, not trusted; an
     invalid one simply gets no `liked` list. */
  let liked = [];
  const h = req.headers.get('authorization') || '';
  const claim = h.startsWith('Bearer ') ? verifyMemberToken(h.slice(7)) : null;
  if (claim?.sub) {
    const feedIds = items.filter(i => i.type !== 'opinion').map(i => i.id);
    const opIds = items.filter(i => i.type === 'opinion').map(i => i.id);
    const [f, o] = await Promise.all([
      feedIds.length
        ? sb.from('feed_reactions').select('content_type, content_id').eq('member_id', claim.sub).in('content_id', feedIds)
        : { data: [] },
      opIds.length
        ? sb.from('opinion_likes').select('opinion_id').eq('member_id', claim.sub).in('opinion_id', opIds)
        : { data: [] },
    ]);
    liked = [
      ...(f.data || []).map(r => `${r.content_type}:${r.content_id}`),
      ...(o.data || []).map(r => `opinion:${r.opinion_id}`),
    ].filter(k => seen.has(k));
  }

  return ok({ counts, liked, available: !error });
}
