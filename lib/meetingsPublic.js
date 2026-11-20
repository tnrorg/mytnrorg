/* ── Virtual Hall meetings, as the PUBLIC site may see them ──────────────────
 *
 * Scheduled TNR meetings are announced on the home page ("Virtual Hall") and
 * in the Feed. Clicking one takes a signed-in member to My Meetings, where the
 * Join button lives; anyone else is sent to sign in first and brought back.
 *
 * WHAT IS PUBLIC, AND WHAT IS NOT
 *
 * Only the announcement: title, type, when, how long, and whether it is live.
 * Nothing that lets someone into the room or says who is in it — no room id,
 * passcode, host, participant list, description or agenda. Joining is still
 * decided by the member APIs (invitation, waiting room, passcode), exactly as
 * before; being listed here grants nothing.
 *
 * Never listed:
 *   - interviews — a candidate's interview is not a public event;
 *   - meetings an admin has unticked "Show on website" for;
 *   - cancelled, finished or past meetings.
 *
 * Safe on the client — no secrets, no server-only imports.
 */
import { effectiveStatus, typeLabel } from './meetings';

/** Never shown publicly, whatever the "show on website" switch says. */
export const NEVER_PUBLIC_TYPES = ['interview'];

/* Column sets, tried in order. Postgres rejects a whole select when one named
   column is missing, so before migration_meetings_public.sql (or the
   meeting-types migration) has run, the next, smaller set is used. */
export const PUBLIC_MEETING_COLUMN_SETS = [
  'id, title, meeting_type, meeting_type_other, scheduled_at, duration_minutes, status, show_on_website',
  'id, title, meeting_type, meeting_type_other, scheduled_at, duration_minutes, status',
  'id, title, meeting_type, scheduled_at, duration_minutes, status',
];

export const PUBLIC_LIMIT = 12;

/** One row → the public announcement, or null when it must not be shown. */
export function publicMeeting(m, now = Date.now()) {
  if (!m?.id || !m?.title || !m?.scheduled_at) return null;
  if (NEVER_PUBLIC_TYPES.includes(m.meeting_type)) return null;
  if (m.show_on_website === false) return null;
  const status = effectiveStatus(m, now);
  if (status !== 'scheduled' && status !== 'live') return null;
  return {
    id: m.id,
    title: String(m.title).trim().slice(0, 160),
    type: typeLabel(m),
    scheduled_at: m.scheduled_at,
    duration_minutes: Number(m.duration_minutes) || 60,
    status,
  };
}

/** Rows → announcements: live first, then soonest first. */
export function publicMeetings(rows, now = Date.now()) {
  return (rows || [])
    .map(m => publicMeeting(m, now)).filter(Boolean)
    .sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1)
      || Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at))
    .slice(0, PUBLIC_LIMIT);
}

/* Where a click goes. My Meetings for a signed-in member; otherwise sign-in,
   which returns to My Meetings afterwards. */
export const MY_MEETINGS = '/member/meetings';
export const meetingHref = (signedIn) =>
  (signedIn ? MY_MEETINGS : `/member/login?next=${encodeURIComponent(MY_MEETINGS)}`);

/** "45 min", "1 hr", "1 hr 30 min". */
export function durationText(min) {
  const n = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(n / 60), m = n % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** "Live now", "Starts in 25 min", "Starts in 3 hours", "Tomorrow", "In 4 days". */
export function startsIn(m, now = Date.now()) {
  if (m?.status === 'live') return 'Live now';
  const mins = Math.round((Date.parse(m?.scheduled_at) - now) / 60000);
  if (!Number.isFinite(mins)) return '';
  if (mins <= 0) return 'Starting now';
  if (mins < 60) return `Starts in ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `Starts in ${hrs} hour${hrs === 1 ? '' : 's'}`;
  const days = Math.round(hrs / 24);
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/* Reminder dismissal is remembered per meeting AND per state, so closing the
   "in 2 days" reminder does not also hide the "Live now" one later. */
export const reminderKey = (m) => `${m.id}:${m.status === 'live' ? 'live' : 'soon'}`;
