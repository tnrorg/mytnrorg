import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { ok, fail, readJson } from '@/lib/api';
import { cleanComment, validateComment, withinEditWindow, EDIT_WINDOW_MINUTES } from '@/lib/opinionComments';
import { FEED_TYPES, contentIsPublic, publicAuthor, countLinks, MAX_LINKS, notifyOnce } from '@/lib/engagement';

export const dynamic = 'force-dynamic';

/* Comments on a news post, success story or opportunity.
 *
 * The same rules as comments on opinions (app/api/public/opinions/comments),
 * which the feed keeps using for opinions:
 *
 *   GET     anyone — live comments on a PUBLIC item, oldest first, with one
 *           level of replies. Name and (if the member allows it) photo only.
 *   POST    signed-in members — appears at once (post-moderation; anyone can
 *           report it, moderators can hide it).
 *   PATCH   the writer only, within the edit window, marked "edited".
 *   DELETE  the writer (soft delete). Moderators hide comments from the admin
 *           panel instead (/api/admin/engagement), which keeps a record.
 *
 * Comment text is stored and returned PLAIN and rendered as React text, which
 * escapes it — no markup a commenter types can ever run on the page.
 */

const LIMIT = 500;
const FIELDS = 'id, member_id, parent_id, body, created_at, edited_at';

async function people(sb, ids) {
  if (!ids.length) return {};
  const { data } = await sb.from('membership_members')
    .select('id, full_name, photo_url, photo_public, gender').in('id', ids).is('deleted_at', null);
  return Object.fromEntries((data || []).map(m => [m.id, publicAuthor(m)]));
}

export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const type = String(p.get('type') || ''), id = String(p.get('id') || '').toLowerCase();
  if (!FEED_TYPES.includes(type)) return ok({ comments: [] });

  const sb = supabaseAdmin();
  const item = await contentIsPublic(sb, type, id);
  if (!item) return ok({ comments: [] });            // unpublished: its thread goes with it

  const { data, error } = await sb.from('feed_comments').select(FIELDS)
    .eq('content_type', type).eq('content_id', id)
    .eq('status', 'approved').is('deleted_at', null)
    .order('created_at', { ascending: true }).limit(LIMIT);
  if (error) return ok({ comments: [], available: false });

  const who = await people(sb, [...new Set((data || []).map(c => c.member_id))]);
  // A reply whose parent has been hidden or deleted is not shown on its own.
  const live = new Set((data || []).filter(c => !c.parent_id).map(c => c.id));
  return ok({
    comments: (data || [])
      .filter(c => !c.parent_id || live.has(c.parent_id))
      .map(c => ({ ...c, parent_id: c.parent_id || null, edited_at: c.edited_at || null, author: who[c.member_id] || null })),
  });
}

export async function POST(req) {
  const { member, res } = await requireMember(req);
  if (res) return fail('SIGN_IN_REQUIRED', 401, { message: 'Please sign in to your member portal to comment.' });

  const b = await readJson(req);
  const type = String(b?.type || ''), id = String(b?.id || '').toLowerCase();
  const body = cleanComment(b?.body);
  if (!FEED_TYPES.includes(type)) return fail('INVALID', 400, { message: 'Comments are not open on this item.' });

  const problem = validateComment(body);
  if (problem) return fail('INVALID', 400, { message: problem });
  if (countLinks(body) > MAX_LINKS) return fail('INVALID', 400, { message: `Please include no more than ${MAX_LINKS} links in a comment.` });

  const sb = supabaseAdmin();
  const item = await contentIsPublic(sb, type, id);
  if (!item) return fail('NOT_FOUND', 404, { message: 'This post is no longer available.' });

  /* Flood control, per member: ten in five minutes (as on opinions), fifty a
     day, and not the same words twice on the same post within ten minutes. */
  const recent = (ms) => sb.from('feed_comments').select('id', { count: 'exact', head: true })
    .eq('member_id', member.id).gte('created_at', new Date(Date.now() - ms).toISOString());
  const [{ count: burst }, { count: daily }] = await Promise.all([recent(5 * 60e3), recent(24 * 3600e3)]);
  if ((burst || 0) >= 10) return fail('RATE_LIMIT', 429, { message: 'You have posted several comments just now. Please wait a few minutes.' });
  if ((daily || 0) >= 50) return fail('RATE_LIMIT', 429, { message: 'You have reached today\'s comment limit. Please try again tomorrow.' });
  const { count: same } = await sb.from('feed_comments').select('id', { count: 'exact', head: true })
    .eq('member_id', member.id).eq('content_type', type).eq('content_id', id).eq('body', body)
    .gte('created_at', new Date(Date.now() - 10 * 60e3).toISOString());
  if ((same || 0) > 0) return fail('DUPLICATE', 409, { message: 'You have already posted that comment.' });

  /* One level of replies. A reply to a reply attaches to its top-level
     comment — enforced here, whatever the browser sent. The parent must be
     live and on THIS item, so a reply cannot be moved onto another post. */
  let parentId = null, parentOwner = null;
  if (b?.parent_id) {
    const { data: parent } = await sb.from('feed_comments')
      .select('id, member_id, parent_id, content_type, content_id, status, deleted_at')
      .eq('id', String(b.parent_id)).maybeSingle();
    if (parent && !parent.deleted_at && parent.status === 'approved'
        && parent.content_type === type && parent.content_id === id) {
      parentId = parent.parent_id || parent.id;
      parentOwner = parent.member_id;
    }
  }

  const { data, error } = await sb.from('feed_comments')
    .insert({ content_type: type, content_id: id, member_id: member.id, body, parent_id: parentId })
    .select(FIELDS).single();
  if (error) return fail('COMMENT_FAILED', 500, {
    message: /feed_comments/i.test(error.message || '')
      ? 'Comments are not set up yet. Run migration_feed_engagement.sql in Supabase.'
      : 'Could not post your comment. Please try again.',
  });

  // Tell the person being answered; or, for a story, the member it is about.
  const name = member.full_name || 'A member';
  if (parentOwner) {
    await notifyOnce(sb, { memberId: parentOwner, actorId: member.id, title: `${name} replied to your comment`,
      body, link: item.link, category: 'reply' });
  } else if (item.ownerId) {
    await notifyOnce(sb, { memberId: item.ownerId, actorId: member.id, title: `${name} commented on your success story`,
      body, link: item.link, category: 'comment' });
  }

  return ok({ comment: { ...data, parent_id: data.parent_id || null, edited_at: null, author: publicAuthor(member) } });
}

export async function PATCH(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const b = await readJson(req);
  const id = String(b?.id || '').trim();
  const body = cleanComment(b?.body);
  if (!id) return fail('INVALID', 400, { message: 'Missing comment.' });
  const problem = validateComment(body);
  if (problem) return fail('INVALID', 400, { message: problem });
  if (countLinks(body) > MAX_LINKS) return fail('INVALID', 400, { message: `Please include no more than ${MAX_LINKS} links in a comment.` });

  const sb = supabaseAdmin();
  const { data: c } = await sb.from('feed_comments')
    .select('id, member_id, created_at, status, deleted_at').eq('id', id).maybeSingle();
  if (!c || c.deleted_at || c.status !== 'approved') return fail('NOT_FOUND', 404, { message: 'Comment not found.' });
  if (c.member_id !== member.id) return fail('FORBIDDEN', 403, { message: 'You can only edit your own comment.' });
  if (!withinEditWindow(c.created_at)) return fail('TOO_LATE', 403, {
    message: `Comments can be edited for ${EDIT_WINDOW_MINUTES} minutes after posting.`,
  });

  const now = new Date().toISOString();
  const { error } = await sb.from('feed_comments').update({ body, edited_at: now, updated_at: now }).eq('id', id);
  if (error) return fail('EDIT_FAILED', 500, { message: 'Could not save that change.' });
  return ok({ id, body, edited_at: now });
}

export async function DELETE(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const id = String(new URL(req.url).searchParams.get('id') || '').trim();
  if (!id) return fail('INVALID', 400, { message: 'Missing comment.' });

  const sb = supabaseAdmin();
  const { data: c } = await sb.from('feed_comments').select('id, member_id, deleted_at').eq('id', id).maybeSingle();
  if (!c || c.deleted_at) return fail('NOT_FOUND', 404, { message: 'Comment not found.' });
  if (c.member_id !== member.id) return fail('FORBIDDEN', 403, { message: 'You can only remove your own comment.' });

  const now = new Date().toISOString();
  const { error } = await sb.from('feed_comments').update({ deleted_at: now, deleted_by: 'self', updated_at: now }).eq('id', id);
  if (error) return fail('DELETE_FAILED', 500, { message: 'Could not remove that comment.' });
  return ok({ removed: true, by: 'self' });
}
