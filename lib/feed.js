/* ── TNR Feed: one list from the modules that already publish ─────────────────
 *
 * Pure. Takes the responses of the existing PUBLIC endpoints and turns them
 * into one list of feed items, newest first.
 *
 * NOTHING NEW IS PUBLISHED HERE. There is no feed table and no feed endpoint:
 * every item comes from an endpoint the public site already uses, so it has
 * already been through that module's own approval workflow and visibility
 * rules — published news only, published opinions only, approved success
 * stories only, open-to-the-public opportunity notices only. An item that a
 * module would not show on its own page cannot appear here, because the feed
 * never sees it. Every item links to the page that module already has.
 *
 * `ref` is the item's identity for likes, comments and shares: its content
 * type and the id of its own row. Type plus id — never the id alone — so a
 * news post and a story that happened to share an id could never collide.
 */

import { fmtMeetingTime } from './meetings';
import { MY_MEETINGS, durationText } from './meetingsPublic';

export const FEED_TYPES = [
  { key: 'news', label: 'News', plural: 'News & Announcements' },
  { key: 'opinion', label: 'Opinion', plural: 'Opinions' },
  { key: 'story', label: 'Success Story', plural: 'Success Stories' },
  { key: 'opportunity', label: 'Opportunity', plural: 'Opportunities' },
  { key: 'meeting', label: 'Meeting', plural: 'Virtual Hall' },
];

/* The endpoints, and how each response maps to feed items. */
export const FEED_SOURCES = {
  news: '/api/public/news',
  opinion: '/api/public/opinions',
  story: '/api/public/success-stories',
  opportunity: '/api/public/opportunities',
  meeting: '/api/public/meetings',
};

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const time = (d) => { const t = d ? Date.parse(d) : NaN; return Number.isFinite(t) ? t : 0; };

export function newsItems(j) {
  return (j?.posts || []).filter(p => p?.slug && p?.title).map(p => ({
    key: `news:${p.slug}`, type: 'news',
    tag: clean(p.category) || 'News',
    title: clean(p.title), text: clean(p.summary),
    image: p.cover_url || null,
    date: p.published_at || p.created_at || null,
    href: `/media/news/${encodeURIComponent(p.slug)}`,
    by: null,
    ref: p.id ? { type: 'news', id: p.id } : null,
  }));
}

export function opinionItems(j) {
  return (j?.opinions || []).filter(o => o?.slug && o?.published_title).map(o => ({
    key: `opinion:${o.slug}`, type: 'opinion',
    tag: 'Opinion',
    title: clean(o.published_title), text: clean(o.published_summary),
    image: o.published_cover || null,
    date: o.published_at || null,
    href: `/media/opinions/${encodeURIComponent(o.slug)}`,
    by: o.author?.full_name ? clean(o.author.full_name) : null,
    ref: o.id ? { type: 'opinion', id: o.id, slug: o.slug } : null,
  }));
}

/* Success stories have no page of their own; each links to its place on the
   stories page. */
export function storyItems(j) {
  const authors = j?.authors || {};
  return (j?.stories || []).filter(s => s?.id && s?.title).map(s => ({
    key: `story:${s.id}`, type: 'story',
    tag: 'Success Story',
    title: clean(s.title), text: clean(s.description),
    image: s.image_url || null,
    date: s.published_at || s.achieved_on || null,
    // Its own place on the stories page (each story carries an id anchor).
    href: `/media/success-stories#story-${s.id}`,
    by: authors[s.id]?.name ? clean(authors[s.id].name) : null,
    ref: { type: 'story', id: s.id },
  }));
}

/* Opportunity notices open on the opportunities page, which decides what a
   visitor may see of each (members get the full details). Closed notices are
   left out — a feed is for what is current. */
export function opportunityItems(j) {
  return (j?.opportunities || []).filter(o => o?.id && o?.title && o.state !== 'closed').map(o => ({
    key: `opportunity:${o.id}`, type: 'opportunity',
    tag: clean(o.category === 'Other' && o.category_other ? o.category_other : o.category) || 'Opportunity',
    title: clean(o.title), text: clean(o.short_description),
    image: o.cover_url || null,
    date: o.published_at || o.created_at || null,
    href: `/opportunities#opportunity-${o.id}`,
    by: o.organization ? clean(o.organization) : null,
    ref: { type: 'opportunity', id: o.id },
  }));
}

/* Upcoming and live Virtual Hall meetings (lib/meetingsPublic.js decides
   which — never interviews, never hidden ones). They lead the feed until they
   are over and then drop out (see buildFeed). The link is My Meetings; a visitor who is not signed in is sent
   to sign in first and then brought back there. No likes or comments — `ref`
   is null — a meeting notice is not a post. */
export function meetingItems(j) {
  return (j?.meetings || []).filter(m => m?.id && m?.title && m?.scheduled_at).map(m => ({
    key: `meeting:${m.id}`, type: 'meeting',
    tag: m.status === 'live' ? 'Live now · Virtual Hall' : `Virtual Hall · ${clean(m.type) || 'Meeting'}`,
    title: clean(m.title),
    text: `${fmtMeetingTime(m.scheduled_at)} · ${durationText(m.duration_minutes)}`,
    image: null,
    date: m.scheduled_at,
    href: MY_MEETINGS,
    cta: m.status === 'live' ? 'Join from My Meetings' : 'Open in My Meetings',
    live: m.status === 'live',
    by: null,
    ref: null,
  }));
}

const MAPPERS = { news: newsItems, opinion: opinionItems, story: storyItems, opportunity: opportunityItems, meeting: meetingItems };

/** `responses` maps a source key to its parsed JSON (or null when it failed). */
export function buildFeed(responses) {
  const seen = new Set();
  const items = [];
  for (const [type, map] of Object.entries(MAPPERS)) {
    let rows = [];
    try { rows = map(responses?.[type]); } catch { rows = []; }
    for (const it of rows) {
      if (seen.has(it.key)) continue;     // a module repeating a record
      seen.add(it.key);
      items.push(it);
    }
  }
  /* Meetings are time-bound, so they lead the feed in the order the API gives
     them — live first, then the soonest — instead of by "newest date", which
     would put a meeting next month above one that is live right now. They
     drop out once they are over. Everything else follows, newest first. */
  const meetings = items.filter(it => it.type === 'meeting');
  const rest = items.filter(it => it.type !== 'meeting').sort((a, b) => time(b.date) - time(a.date));
  return [...meetings, ...rest];
}
