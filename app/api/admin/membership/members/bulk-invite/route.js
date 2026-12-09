import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin, isSuperAdmin } from '@/lib/guard';
import { ok, fail, readJson } from '@/lib/api';
import { clientIp } from '@/lib/audit';
import { makeInviteToken, inviteExpiry } from '@/lib/membership/auth';
import { sendPortalAccessInvite } from '@/lib/membership/emails';
import { logMembershipAudit } from '@/lib/membership/core';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/* Portal access for members who have no password.
 *
 * After the December 2026 rebuild every restored member has an account but no
 * password. This sends each of them a one-time "set a new password" link.
 *
 * WHO IS PICKED: active members with no password who have not been sent this
 * email yet (invite_sent_at is null). Sending stamps invite_sent_at, so a
 * member is never emailed twice by this route, however many times the button
 * is pressed or two admins press it together. A member who needs another link
 * uses "Forgot password", or an admin uses Resend Invite on their row.
 *
 * SMALL BATCHES: the page calls this repeatedly, BATCH members at a time, so
 * no single request outlives the serverless time limit and progress is
 * visible. DAILY_CAP keeps the day's total under the mail provider's limit
 * with room left for OTPs and ordinary notices.
 *
 * Super Admin only: this emails the whole membership.
 */
const BATCH = 12;
const DAILY_CAP = 2000;
const ACTIVE = ['approved', 'active'];

async function counts(sb) {
  const base = () => sb.from('membership_members')
    .select('id', { count: 'exact', head: true })
    .in('status', ACTIVE).is('deleted_at', null);
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [total, withPassword, waiting, sent, sentToday] = await Promise.all([
    base(),
    base().not('password_hash', 'is', null),
    base().is('password_hash', null).is('invite_sent_at', null),
    base().is('password_hash', null).not('invite_sent_at', 'is', null),
    base().gte('invite_sent_at', since),
  ]);
  return {
    members: total.count || 0,
    with_password: withPassword.count || 0,
    not_yet_emailed: waiting.count || 0,
    emailed_no_password_yet: sent.count || 0,
    sent_last_24h: sentToday.count || 0,
    daily_cap: DAILY_CAP,
  };
}

export async function GET(req) {
  const { admin, res } = await requireAdmin(req);
  if (res) return res;
  if (!isSuperAdmin(admin)) return fail('FORBIDDEN', 403, { message: 'Super Admin only.' });
  return ok({ counts: await counts(supabaseAdmin()) });
}

export async function POST(req) {
  const { admin, res } = await requireAdmin(req);
  if (res) return res;
  if (!isSuperAdmin(admin)) return fail('FORBIDDEN', 403, { message: 'Super Admin only.' });

  const b = await readJson(req);
  if (b.confirm !== 'SEND') return fail('CONFIRM_REQUIRED', 400, { message: 'Confirmation missing.' });

  const sb = supabaseAdmin();
  const before = await counts(sb);
  const room = DAILY_CAP - before.sent_last_24h;
  if (room <= 0)
    return ok({ sent: 0, failed: [], done: false, capped: true, counts: before,
      message: `Daily limit of ${DAILY_CAP} reached. Continue tomorrow.` });

  const { data: rows, error } = await sb.from('membership_members')
    .select('id, membership_id, first_name, email')
    .in('status', ACTIVE).is('deleted_at', null)
    .is('password_hash', null).is('invite_sent_at', null)
    .order('membership_id').limit(Math.min(BATCH, room));
  if (error) return fail('LOAD_FAILED', 500, { message: 'Could not load members.' });

  let sent = 0;
  const failed = [];
  for (const m of rows || []) {
    const token = makeInviteToken();
    const now = new Date().toISOString();
    /* Claim the row first: only the request that flips invite_sent_at from
       null gets to send, so two admins pressing the button cannot double-send. */
    const { data: claimed } = await sb.from('membership_members')
      .update({ invite_token: token, invite_expires_at: inviteExpiry(), invite_sent_at: now })
      .eq('id', m.id).is('invite_sent_at', null).is('password_hash', null)
      .select('id');
    if (!claimed || !claimed.length) continue;

    try {
      await sendPortalAccessInvite(m, token);
      sent++;
    } catch (e) {
      /* Release the claim so the member is picked up again next time. */
      await sb.from('membership_members')
        .update({ invite_token: null, invite_expires_at: null, invite_sent_at: null })
        .eq('id', m.id).eq('invite_token', token);
      failed.push({ membership_id: m.membership_id, reason: String(e?.message || 'send failed').slice(0, 120) });
      /* A failing mail server fails every message; stop rather than hammer it. */
      if (failed.length >= 3) break;
    }
  }

  await logMembershipAudit({
    admin_name: admin.username, action: 'PORTAL_ACCESS_INVITES_SENT',
    target_type: 'member', target_id: 'bulk',
    reason: `sent ${sent}, failed ${failed.length}`, ip: clientIp(req),
  }).catch(() => {});

  const after = await counts(sb);
  return ok({
    sent, failed, counts: after,
    done: after.not_yet_emailed === 0,
    stopped: failed.length >= 3,
    message: failed.length >= 3 ? 'Stopped: the mail server is rejecting messages.' : undefined,
  });
}
