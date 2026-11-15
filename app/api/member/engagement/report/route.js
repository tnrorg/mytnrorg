import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireMember } from '@/lib/membership/auth';
import { ok, fail, readJson } from '@/lib/api';
import { REPORT_REASONS } from '@/lib/engagement';

export const dynamic = 'force-dynamic';

/* Report a comment for review.
 *
 *   POST { source: 'feed' | 'opinion', comment_id, reason, note? }
 *
 * Signed-in members only, once per comment (a unique constraint — reporting
 * again is accepted quietly and changes nothing), never their own comment,
 * and at most twenty a day so the queue cannot be flooded.
 *
 * Reporting does not hide anything by itself. It puts the comment in front
 * of a moderator (Admin → Comments & Reports), who decides. The reporter's
 * identity is visible to moderators only, never to the person reported.
 */
export async function POST(req) {
  const { member, res } = await requireMember(req); if (res) return res;
  const b = await readJson(req);
  const source = String(b?.source || '');
  const commentId = String(b?.comment_id || '').trim();
  const reason = String(b?.reason || '');
  const note = String(b?.note || '').trim().slice(0, 500) || null;

  if (!['feed', 'opinion'].includes(source) || !commentId) return fail('INVALID', 400, { message: 'Missing comment.' });
  if (!REPORT_REASONS.includes(reason)) return fail('INVALID', 400, { message: 'Please choose a reason.' });

  const sb = supabaseAdmin();
  const { data: c } = source === 'feed'
    ? await sb.from('feed_comments').select('id, member_id, status, deleted_at').eq('id', commentId).maybeSingle()
    : await sb.from('opinion_comments').select('id, member_id, deleted_at').eq('id', commentId).maybeSingle();
  if (!c || c.deleted_at || (source === 'feed' && c.status !== 'approved'))
    return fail('NOT_FOUND', 404, { message: 'That comment is no longer visible.' });
  if (c.member_id === member.id) return fail('INVALID', 400, { message: 'You cannot report your own comment.' });

  const { count } = await sb.from('feed_comment_reports').select('id', { count: 'exact', head: true })
    .eq('member_id', member.id).gte('created_at', new Date(Date.now() - 24 * 3600e3).toISOString());
  if ((count || 0) >= 20) return fail('RATE_LIMIT', 429, { message: 'You have sent a lot of reports today. Our moderators will review them.' });

  const { error } = await sb.from('feed_comment_reports').upsert(
    { source, comment_id: commentId, member_id: member.id, reason, note },
    { onConflict: 'source,comment_id,member_id', ignoreDuplicates: true });
  if (error) return fail('REPORT_FAILED', 500, {
    message: /feed_comment_reports/i.test(error.message || '')
      ? 'Reporting is not set up yet. Run migration_feed_engagement.sql in Supabase.'
      : 'Could not send your report.',
  });
  return ok({ reported: true });
}
