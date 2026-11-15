import 'server-only';
import crypto from 'crypto';
import { jwtSecret } from '@/lib/jwtSecret';
import { notifyMember, excerpt } from '@/lib/notify';

/* ── Feed engagement: shared server rules ─────────────────────────────────────
 *
 * Content types the engagement tables accept, and how each one is checked.
 *
 *   news         news_posts            (events and announcements are news posts)
 *   story        success_stories
 *   opportunity  opportunities         (scholarships are opportunities)
 *   opinion      opinions — likes and comments live in the EXISTING opinion
 *                tables and are handled by the existing opinion endpoints.
 *                Here opinions only take part in counts, shares and reports.
 *
 * Every write first asks contentIsPublic(): the item must exist and be on the
 * public site RIGHT NOW. A draft, a scheduled post, an expired one, an
 * archived opportunity or an unpublished story cannot be liked, commented on
 * or shared — whatever id a browser sends.
 */

export const FEED_TYPES = ['news', 'story', 'opportunity'];
export const ALL_TYPES = [...FEED_TYPES, 'opinion'];
export const SHARE_CHANNELS = ['whatsapp', 'facebook', 'copy', 'native'];
export const REPORT_REASONS = ['spam', 'abuse', 'harassment', 'misinformation', 'privacy', 'other'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v) => UUID.test(String(v || ''));

/** The content behind (type, id) if it is public now, else null. */
export async function contentIsPublic(sb, type, id) {
  if (!ALL_TYPES.includes(type) || !isUuid(id)) return null;
  const now = Date.now();
  try {
    if (type === 'news') {
      const { data: p } = await sb.from('news_posts')
        .select('id, slug, title, status, publish_at, expires_at').eq('id', id).maybeSingle();
      if (!p || p.status !== 'published' || !p.slug) return null;
      if (p.publish_at && Date.parse(p.publish_at) > now) return null;
      if (p.expires_at && Date.parse(p.expires_at) <= now) return null;
      return { type, id, title: p.title, ownerId: null, link: `/media/news/${p.slug}` };
    }
    if (type === 'story') {
      const { data: s } = await sb.from('success_stories')
        .select('id, title, status, member_id').eq('id', id).maybeSingle();
      if (!s || s.status !== 'published') return null;
      return { type, id, title: s.title, ownerId: s.member_id || null, link: `/media/success-stories#story-${s.id}` };
    }
    if (type === 'opportunity') {
      const { data: o } = await sb.from('opportunities')
        .select('id, title, status').eq('id', id).maybeSingle();
      if (!o || !['published', 'closed'].includes(o.status)) return null;
      return { type, id, title: o.title, ownerId: null, link: `/opportunities#opportunity-${o.id}` };
    }
    if (type === 'opinion') {
      const { data: o } = await sb.from('opinions')
        .select('id, slug, published_title, status, member_id').eq('id', id).maybeSingle();
      if (!o || o.status !== 'published' || !o.slug) return null;
      return { type, id, title: o.published_title, ownerId: o.member_id, link: `/media/opinions/${o.slug}` };
    }
  } catch { /* table missing: treat as not public */ }
  return null;
}

/** A one-way, keyed hash. Never stored or shown in the clear. */
export const digest = (v) => crypto.createHmac('sha256', jwtSecret()).update(String(v)).digest('hex');

/* A commenter, as the public may see them: name, and the photo only if the
   member allows it — exactly as the directory and opinion comments do. No
   membership number, contact details or anything else. */
export const publicAuthor = (m) => (m ? {
  full_name: m.full_name || 'TNR Member',
  photo_url: m.photo_public === false ? null : (m.photo_url || null),
  gender: m.gender || null,
} : null);

/* ── Anti-spam ─────────────────────────────────────────────────────────────── */

/** More than this many links in one comment reads as spam, not conversation. */
export const MAX_LINKS = 2;
export const countLinks = (s) => (String(s || '').match(/\b(?:https?:\/\/|www\.)\S+/gi) || []).length;

/* ── Notifications, without flooding ──────────────────────────────────────────
 *
 * A busy post must not turn one member's bell into a stream. If the same
 * person already has an UNREAD notification for the same page and kind from
 * the last half hour, a new one is not added — they will see the thread when
 * they open the first. Self-notifications are dropped by notifyMember itself.
 */
export async function notifyOnce(sb, { memberId, actorId, title, body, link, category }) {
  if (!memberId || String(memberId) === String(actorId)) return;
  try {
    const since = new Date(Date.now() - 30 * 60_000).toISOString();
    const { count } = await sb.from('membership_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('member_id', memberId).eq('link', link).eq('category', category)
      .is('read_at', null).gte('created_at', since);
    if ((count || 0) > 0) return;
  } catch { /* fall through and notify */ }
  await notifyMember({ memberId, actorId, title, body: excerpt(body), link, category });
}
