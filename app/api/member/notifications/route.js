import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { ok, readJson } from '@/lib/api';
export const dynamic = 'force-dynamic';

/* The signed-in member's own notifications. Never anyone else's: every query
 * below is filtered by the member id taken from the verified session, not
 * from anything the browser sends.
 *
 * GET                              → the newest 100 and the unread count
 *                                    (unchanged — the portal page uses this)
 * GET ?count=1                     → just { unread } — the badge. Cheap: a
 *                                    partial index over unread rows.
 * GET ?limit=20&before=<iso>       → one page, newest first, and has_more
 * GET …&filter=unread              → unread only
 *
 * Notifications for content that has since been unpublished are left out of
 * both the list and the count (see migration_publication_notifications.sql).
 * If that migration has not been run, everything still works as it did.
 */

async function unreadCount(sb, memberId) {
  // Preferred: also delivers any scheduled publication that has fallen due.
  const { data, error } = await sb.rpc('tnr_member_unread_count', { p_member: memberId });
  if (!error && Number.isFinite(Number(data))) return Number(data);
  // Before the migration: the plain count, exactly as before.
  const { count } = await sb.from('membership_notifications')
    .select('id', { count: 'exact', head: true }).eq('member_id', memberId).is('read_at', null);
  return count || 0;
}

/** Drop rows whose publication has been withdrawn. */
async function withoutWithdrawn(sb, rows) {
  const ids = [...new Set(rows.map(r => r.event_id).filter(Boolean))];
  if (!ids.length) return rows;
  const { data, error } = await sb.from('tnr_publication_events')
    .select('id').in('id', ids).not('withdrawn_at', 'is', null);
  if (error || !data?.length) return rows;
  const gone = new Set(data.map(r => r.id));
  return rows.filter(r => !gone.has(r.event_id));
}

export async function GET(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const sb = supabaseAdmin();
  const p = new URL(req.url).searchParams;

  if (p.get('count')) return ok({ unread: await unreadCount(sb, member.id) });

  const paged = p.has('limit') || p.has('before') || p.has('filter');
  const limit = paged ? Math.min(50, Math.max(1, Number(p.get('limit')) || 20)) : 100;

  let q = sb.from('membership_notifications').select('*')
    .eq('member_id', member.id)
    .order('created_at', { ascending: false })
    .limit(paged ? limit + 1 : limit);
  if (p.get('filter') === 'unread') q = q.is('read_at', null);
  const before = p.get('before');
  if (before && !Number.isNaN(Date.parse(before))) q = q.lt('created_at', new Date(before).toISOString());

  const { data } = await q;
  let rows = data || [];
  const has_more = paged && rows.length > limit;
  if (has_more) rows = rows.slice(0, limit);
  const next_before = has_more ? rows[rows.length - 1]?.created_at : null;
  rows = await withoutWithdrawn(sb, rows);

  return ok({ notifications: rows, unread: await unreadCount(sb, member.id), has_more, next_before });
}

export async function PATCH(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();
  const now = new Date().toISOString();
  let q = sb.from('membership_notifications').update({ read_at: now }).eq('member_id', member.id).is('read_at', null);
  if (b.id) q = q.eq('id', b.id);
  await q;
  return ok({ marked: true, unread: await unreadCount(sb, member.id) });
}
