import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { ok, fail, readJson } from '@/lib/api';
import { FEED_TYPES, contentIsPublic } from '@/lib/engagement';

export const dynamic = 'force-dynamic';

/* Like or unlike a news post, success story or opportunity.
 *
 *   POST { type, id, liked: true | false }  →  { liked, likes }
 *
 * SIGNED-IN MEMBERS ONLY — requireMember verifies the session and refuses a
 * suspended account.
 *
 * It SETS the state rather than toggling it. "Make it liked" sent twice is
 * still one like; a toggle sent twice (a double tap, a retried request) would
 * undo itself. The database's unique (type, id, member) constraint is the
 * final guard: two requests racing each other cannot produce two rows.
 *
 * Opinions keep their existing like endpoint (/api/public/opinions/like),
 * which the feed calls for them.
 */
const PER_HOUR = 120;

export async function POST(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const b = await readJson(req);
  const type = String(b?.type || '');
  const id = String(b?.id || '').toLowerCase();
  const want = b?.liked !== false;

  if (!FEED_TYPES.includes(type)) return fail('INVALID', 400, { message: 'This item cannot be liked here.' });
  const sb = supabaseAdmin();
  const item = await contentIsPublic(sb, type, id);
  if (!item) return fail('NOT_FOUND', 404, { message: 'This post is no longer available.' });

  const mine = () => sb.from('feed_reactions').delete()
    .eq('content_type', type).eq('content_id', id).eq('member_id', member.id);

  if (!want) {
    const { error } = await mine();
    if (error) return fail('LIKE_FAILED', 500, { message: 'Could not update your like.' });
  } else {
    const since = new Date(Date.now() - 3600e3).toISOString();
    const { count } = await sb.from('feed_reactions').select('id', { count: 'exact', head: true })
      .eq('member_id', member.id).gte('created_at', since);
    if ((count || 0) >= PER_HOUR) return fail('RATE_LIMIT', 429, { message: 'You have liked a lot of posts just now. Please try again later.' });

    const { error } = await sb.from('feed_reactions')
      .upsert({ content_type: type, content_id: id, member_id: member.id },
        { onConflict: 'content_type,content_id,member_id', ignoreDuplicates: true });
    if (error) return fail('LIKE_FAILED', 500, {
      message: /feed_reactions/i.test(error.message || '')
        ? 'Likes are not set up yet. Run migration_feed_engagement.sql in Supabase.'
        : 'Could not update your like.',
    });
  }

  const { count: likes } = await sb.from('feed_reactions').select('id', { count: 'exact', head: true })
    .eq('content_type', type).eq('content_id', id);
  return ok({ liked: want, likes: likes || 0 });
}
