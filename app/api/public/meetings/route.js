import { supabaseAdmin } from '@/lib/supabaseServer';
import { ok } from '@/lib/api';
import { PUBLIC_MEETING_COLUMN_SETS, NEVER_PUBLIC_TYPES, publicMeetings } from '@/lib/meetingsPublic';

export const dynamic = 'force-dynamic';

/* Public: upcoming and live Virtual Hall meetings, for the home page and the
 * Feed. Announcement fields only — see lib/meetingsPublic.js for what is
 * deliberately left out and why. Interviews and meetings an admin chose to
 * hide are filtered in the query AND again in publicMeeting(). */
export async function GET() {
  const sb = supabaseAdmin();
  // The longest a meeting can run is 12 hours; anything that started earlier
  // than that is over, live grace included.
  const since = new Date(Date.now() - 13 * 3600 * 1000).toISOString();

  for (const cols of PUBLIC_MEETING_COLUMN_SETS) {
    let q = sb.from('meetings').select(cols)
      .in('status', ['scheduled', 'live'])
      .gte('scheduled_at', since)
      .order('scheduled_at', { ascending: true })
      .limit(60);
    for (const t of NEVER_PUBLIC_TYPES) q = q.neq('meeting_type', t);
    if (cols.includes('show_on_website')) q = q.eq('show_on_website', true);

    const { data, error } = await q;
    if (!error) return ok({ meetings: publicMeetings(data) });
  }
  // Meetings module not installed: the sections simply do not render.
  return ok({ meetings: [] });
}
