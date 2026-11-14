import 'server-only';
import { supabaseAdmin } from '@/lib/supabaseServer';

/* ── Publication events → member notifications ────────────────────────────────
 *
 * The one call a publishing route makes after its database write has
 * SUCCEEDED. Nothing else creates these notifications.
 *
 *     admin publishes → the content row is saved → announcePublication()
 *       → one event (unique per piece of content)
 *       → one notification per eligible member, in the existing
 *         membership_notifications table
 *
 * Rules every caller relies on:
 *
 *   1. CALL IT ONLY AFTER SUCCESS. Every hook in this codebase sits after the
 *      `if (error) return fail(…)` of the publishing write. A failed save
 *      returns before reaching it.
 *   2. ONCE PER PIECE OF CONTENT. The database is unique on (kind, ref_id), so
 *      editing, re-approving, unpublishing and publishing again, or a retried
 *      request, never notifies a second time. Safe to call on every publish.
 *   3. NEVER FAILS THE REQUEST. The content is published whether or not the
 *      announcement could be made. If the migration has not been run yet, or
 *      the database is briefly unreachable, the publish still succeeds and
 *      this returns quietly.
 *   4. PUBLIC FIELDS ONLY. Titles and summaries passed here are what the
 *      public page already shows. Never pass draft text, notes, or anything
 *      the content's own page would not display.
 *
 * Adding a module later: add it to KINDS below (and to the migration's check
 * constraint), call announcePublication() where it publishes and
 * withdrawPublication() where it unpublishes. Nothing else changes.
 */

/* `kind` is the MODULE the content belongs to, and is half of the
   once-only key — so a news post whose category is changed from News to Event
   and published again is still the same post and is not announced twice.
   `category` is what the notification says and which icon it gets. */
export const KINDS = ['news', 'announcement', 'opinion', 'opportunity', 'success_story', 'update'];

export const CATEGORIES = {
  news:          'Latest TNR News',
  announcement:  'New TNR Announcement',
  event:         'New TNR Event',
  opinion:       'New TNR Opinion Published',
  opportunity:   'New Opportunity',
  scholarship:   'New Scholarship Opportunity',
  success_story: 'New Success Story',
  update:        'TNR Community Update',
};

const clip = (s, n) => {
  const v = String(s ?? '').replace(/\s+/g, ' ').trim();
  return v.length > n ? `${v.slice(0, n - 1)}…` : v;
};

/** The notification's description: the item's own title, then its summary. */
export function describe(title, summary) {
  const t = clip(title, 140);
  const s = clip(summary, 220);
  return s ? `${t} — ${s}` : t;
}

/**
 * @returns {Promise<{ announced: boolean, eventId?: string, skipped?: string }>}
 */
export async function announcePublication({
  kind, category = kind, refId, title, summary, link, memberLink = null,
  audience = 'members', isPublic = true, excludeMemberId = null, liveAt = null,
}) {
  const label = CATEGORIES[category];
  if (!KINDS.includes(kind) || !label || !refId || !title || !link) return { announced: false, skipped: 'incomplete' };
  try {
    const { data, error } = await supabaseAdmin().rpc('tnr_record_publication', {
      p_kind: kind,
      p_ref_id: String(refId),
      p_title: label,
      p_body: describe(title, summary),
      p_link: link,
      p_member_link: memberLink,
      p_category: category,
      p_audience: audience,
      p_is_public: isPublic,
      p_exclude_member: excludeMemberId || null,
      p_deliver_after: liveAt || null,
    });
    if (error) return { announced: false, skipped: 'database' };
    return data ? { announced: true, eventId: data } : { announced: false, skipped: 'already_announced' };
  } catch {
    return { announced: false, skipped: 'database' };
  }
}

/** Unpublished or deleted: hide its notification. Never throws. */
export async function withdrawPublication(kind, refId) {
  if (!KINDS.includes(kind) || !refId) return;
  try {
    await supabaseAdmin().rpc('tnr_withdraw_publication', { p_kind: kind, p_ref_id: String(refId) });
  } catch { /* the content change has already happened; nothing to undo */ }
}

/* ── How a piece of content is described ── */

/** News posts: their category decides between news, an announcement and an event. */
export function newsCategory(category) {
  if (category === 'Event') return 'event';
  if (category === 'Announcement' || category === 'Press Release') return 'announcement';
  return 'news';
}

/** Opportunities: scholarships are announced as such; everything else is an opportunity. */
export const opportunityCategory = (category) => (category === 'Scholarship' ? 'scholarship' : 'opportunity');
