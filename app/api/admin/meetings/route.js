import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/supabaseServer';
import { requireAdmin } from '@/lib/guard';
import { logAudit, clientIp } from '@/lib/audit';
import { ok, fail, readJson } from '@/lib/api';
import {
  validateMeeting, MEETING_TYPE_KEYS, STATUSES, DURATION_MIN, DURATION_MAX,
} from '@/lib/meetings';
import {
  newRoomId, resolveAudience, inviteMembers, participantsOf, hostsOf,
  notifyMeeting, sweepLifecycle, sendMeetingReminders, withDerived, MEMBER_FIELDS,
} from '@/lib/meetingsServer';
import { sendMeetingEmail, EMAIL_CHUNK } from '@/lib/meetingsEmail';

export const dynamic = 'force-dynamic';
/* SMTP is slow — one network round trip per member, and the default function
 * limit is ten seconds. Twenty-five invitations never fit, so the platform
 * killed the request mid-send: some members got their email, the admin's
 * button sat on "Emailing…" forever, and nothing said why. */
export const maxDuration = 60;
export const revalidate = 0;

const HINT = 'Administrator: run supabase/migration_meetings.sql.';

/* Name the exact file when the database rejects a new meeting type.
 *
 * Seminar and Other both need migration_meeting_types.sql: one widens a CHECK
 * constraint, the other adds a column. Until it runs, Postgres refuses the
 * write — and the raw message ("violates check constraint
 * meetings_meeting_type_check") tells an office bearer nothing they can act
 * on. They would report the scheduler as broken, which is exactly the loop
 * this whole session has been stuck in. */
function typeMigrationHint(error) {
  const msg = String(error?.message || '');
  const missingColumn = /meeting_type_other/.test(msg) || error?.code === '42703';
  const badType = /meetings_meeting_type_check|meetings_other_needs_label/.test(msg)
    || error?.code === '23514';
  if (!missingColumn && !badType) return null;
  return 'The database has not been updated for the new meeting types yet. '
       + 'Administrator: run supabase/migration_meeting_types.sql in Supabase, '
       + 'then save again. Until then, please choose one of the original types.';
}

/* Before migration_meetings_public.sql has run there is no show_on_website
 * column, and Postgres would refuse the WHOLE save over it. Retry once without
 * it, so scheduling never breaks on an optional switch. */
async function withoutMissingPublicColumn(patch, run) {
  const first = await run();
  if (first.error && 'show_on_website' in patch
      && (/show_on_website/.test(String(first.error.message || '')) || first.error.code === '42703'
        || first.error.code === 'PGRST204')) {
    delete patch.show_on_website;
    return run();
  }
  return first;
}

/* Admin management of TNR Meetings.
 *
 * Reached under the `meetings` permission area (lib/adminScopes.js), enforced
 * centrally in requireAdmin — this file does not re-implement that check, and
 * must not, because a route with its own copy of the rule is a route that can
 * drift from it.
 */

// ── List + dashboard counts ────────────────────────────────────────────────
export async function GET(req) {
  const { res } = await requireAdmin(req); if (res) return res;
  const p = new URL(req.url).searchParams;
  const status = (p.get('status') || '').trim();
  const type = (p.get('type') || '').trim();
  const one = (p.get('id') || '').trim();

  const sb = supabaseAdmin();

  // Correct anything the clock has overtaken before counting it. See
  // sweepLifecycle for why this happens on read rather than on a schedule.
  await sweepLifecycle().catch(() => {});
  // Opportunistic, because this project has no scheduler. See
  // sendMeetingReminders() for the honest limitation that comes with that.
  await sendMeetingReminders().catch(() => {});

  // ── One meeting, in full ──
  if (one) {
    const { data: m } = await sb.from('meetings').select('*').eq('id', one).maybeSingle();
    if (!m) return fail('NOT_FOUND', 404, { message: 'Meeting not found.' });
    const [{ host, coHosts }, participants] = await Promise.all([
      hostsOf(m), participantsOf(m.id),
    ]);
    return ok({ meeting: withDerived(m), host, coHosts, participants });
  }

  // ── The table ──
  let q = sb.from('meetings').select('*').order('scheduled_at', { ascending: false }).limit(500);
  if (STATUSES.includes(status)) q = q.eq('status', status);
  if (MEETING_TYPE_KEYS.includes(type)) q = q.eq('meeting_type', type);

  const { data, error } = await q;
  if (error) return ok({ meetings: [], counts: {}, hint: HINT, detail: error.message });

  const rows = data || [];

  // Hosts and participant counts for the whole page in two queries rather than
  // two per row.
  let hosts = {}, counts = {};
  if (rows.length) {
    const [{ data: hs }, { data: ps }] = await Promise.all([
      sb.from('membership_members').select(MEMBER_FIELDS)
        .in('id', [...new Set(rows.map(r => r.host_id).filter(Boolean))]),
      sb.from('meeting_participants').select('meeting_id, invite_status')
        .in('meeting_id', rows.map(r => r.id)),
    ]);
    hosts = Object.fromEntries((hs || []).map(h => [h.id, h]));
    for (const r of (ps || [])) {
      const c = counts[r.meeting_id] || (counts[r.meeting_id] = { total: 0, joined: 0 });
      c.total += 1;
      if (r.invite_status === 'joined') c.joined += 1;
    }
  }

  const stats = { total: rows.length };
  for (const s of STATUSES) stats[s] = rows.filter(r => r.status === s).length;

  return ok({
    stats,
    meetings: rows.map(m => ({
      ...withDerived(m),
      host: hosts[m.host_id] || null,
      participant_count: counts[m.id]?.total || 0,
      joined_count: counts[m.id]?.joined || 0,
    })),
  });
}

// ── Create / update / cancel ───────────────────────────────────────────────
export async function POST(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const b = await readJson(req);
  const sb = supabaseAdmin();

  /* ── Email the invitations ──
   *
   * SEPARATE FROM CREATING THE MEETING, and chunked, because each invitation
   * is an SMTP round trip. Inviting the whole membership is 293 of them — that
   * cannot happen inside the request that creates the meeting without timing
   * out halfway, leaving a meeting that exists, a list that was half-emailed,
   * and no way to tell which half.
   *
   * So the client loops this in batches and watches the progress. The portal
   * notification still goes out instantly at creation; email follows. */
  if (b.action === 'email_invites') {
    if (!b.id) return fail('INVALID', 400, { message: 'Missing meeting.' });

    const { data: meeting } = await sb.from('meetings').select('*').eq('id', b.id).maybeSingle();
    if (!meeting) return fail('NOT_FOUND', 404, { message: 'Meeting not found.' });

    const kind = ['created', 'rescheduled', 'cancelled', 'reminder'].includes(b.kind)
      ? b.kind : 'created';

    /* Read the list, and SURVIVE the column not existing.
     *
     * Postgres rejects an entire explicit select when one named column is
     * missing — so before migration_meetings_ai.sql has been run, asking for
     * invite_emailed_at returned an error, `rows` was undefined, `pending` was
     * empty, and the route cheerfully answered "Nobody to email." Silently.
     * The same trap that took the hero carousel and the public opportunities
     * feed down, and I walked into it again.
     *
     * Now: try the full select, fall back to the plain one, and say plainly
     * which happened. Without the column, duplicate protection is off — so the
     * caller is told, rather than left to discover it by emailing the
     * committee twice. */
    let rows = null;
    let tracking = true;

    const full = await sb.from('meeting_participants')
      .select('member_id, invite_emailed_at').eq('meeting_id', b.id).order('created_at');

    if (full.error) {
      tracking = false;
      const plain = await sb.from('meeting_participants')
        .select('member_id').eq('meeting_id', b.id).order('created_at');
      if (plain.error) {
        return fail('READ_FAILED', 500, {
          message: 'Could not read the invitation list.',
          detail: plain.error.message,
        });
      }
      rows = plain.data || [];
    } else {
      rows = full.data || [];
    }

    if (!rows.length) {
      return ok({ done: true, sent: 0, remaining: 0, total: 0,
        message: 'Nobody is invited to this meeting yet.' });
    }

    /* Skip anyone already emailed for THIS meeting, unless the admin is
     * deliberately resending. Without it, a second click after a network
     * hiccup emails the whole committee twice. */
    const pending = tracking
      ? rows.filter(r => b.resend || !r.invite_emailed_at)
      : rows;

    /* WHICH CURSOR PAGES THIS SEND.
     *
     * When invite_emailed_at is doing the filtering, the flag IS the cursor:
     * everyone this round emails disappears from `pending` on the next
     * request. Adding an offset on top of that skipped a batch every round —
     * 100 members became 25 sent, 25 sent, then "All invitations already
     * sent." while 50 people were never written to. Two cursors over one
     * shrinking list is always this bug.
     *
     * So: with the flag, always take from the front. Without it (no migration,
     * or a deliberate resend) the list does not shrink and the offset is the
     * only thing that can page it. */
    const useFlag = tracking && !b.resend;
    const from = useFlag ? 0 : (Number(b.offset) || 0);
    const slice = pending.slice(from, from + EMAIL_CHUNK);

    if (!slice.length) {
      return ok({ done: true, sent: 0, remaining: 0, total: pending.length,
        message: pending.length ? 'All invitations already sent.' : 'Nobody to email.' });
    }

    const { data: people } = await sb.from('membership_members')
      .select('id, full_name, email').in('id', slice.map(r => r.member_id));
    const { host } = await hostsOf(meeting);

    let sent = 0, failed = 0, noEmail = 0, lastError = null;
    for (const p of (people || [])) {
      const r = await sendMeetingEmail({ kind, meeting, member: p, host });
      if (r.sent) {
        sent += 1;
        if (tracking) {
          await sb.from('meeting_participants')
            .update({ invite_emailed_at: new Date().toISOString() })
            .eq('meeting_id', b.id).eq('member_id', p.id);
        }
      } else if (r.skipped) noEmail += 1;
      else { failed += 1; lastError = lastError || r.error; }
    }

    const processed = from + slice.length;
    /* Stop when nothing moved.
     *
     * With the flag cursor, a member who has no address or whose send failed
     * is never flagged, so they sit in `pending` for ever. Without this guard
     * the caller asks for the same batch again and again and the button never
     * stops spinning. sent === 0 means this round changed nothing, and the
     * next one would not either — so end it and say what went wrong. */
    const done = useFlag
      ? (sent === 0 || pending.length <= slice.length)
      : processed >= pending.length;
    return ok({
      sent, failed, no_email: noEmail,
      next_offset: useFlag ? 0 : processed,
      remaining: Math.max(0, pending.length - (useFlag ? sent : processed)),
      total: pending.length,
      done,
      tracking,
      /* The reason, not just the tally. "0 sent" with no explanation is what
       * sent an administrator to ask why nothing arrived; SMTP being
       * unconfigured is a five-second fix once it is named. */
      detail: lastError || undefined,
      warning: tracking ? undefined
        : 'Run supabase/migration_meetings_ai.sql — without it, invitations cannot be tracked '
          + 'and pressing this again will email everyone a second time.',
      message: done
        ? (sent
          ? `${sent} invitation(s) emailed.${failed ? ` ${failed} failed.` : ''}${noEmail ? ` ${noEmail} have no email address.` : ''}`
          : failed
            ? `No invitations were sent. ${lastError || 'The mail server rejected them.'}`
            : noEmail
              ? `Nobody was emailed — ${noEmail} invited member(s) have no email address on file.`
              : 'All invitations had already been sent.')
        : `Sending… ${slice.length} of ${pending.length} remaining`,
    });
  }

  // ── Cancel: its own action, never a free-form status write ──
  if (b.action === 'cancel') {
    if (!b.id) return fail('INVALID', 400, { message: 'Missing meeting.' });
    const { data: m } = await sb.from('meetings').select('*').eq('id', b.id).maybeSingle();
    if (!m) return fail('NOT_FOUND', 404, { message: 'Meeting not found.' });
    if (m.status === 'cancelled')
      return ok({ meeting: withDerived(m), unchanged: true, message: 'Already cancelled.' });

    const { data: updated } = await sb.from('meetings').update({
      status: 'cancelled',
      cancelled_reason: String(b.reason || '').trim().slice(0, 300) || null,
    }).eq('id', b.id).select('*').single();

    const notice = await notifyMeeting(updated, 'cancelled');
    await logAudit({
      action: 'MEETING_CANCELLED', actor: admin?.username || 'admin',
      details: updated.title.slice(0, 200), ip: clientIp(req),
    });
    return ok({
      meeting: withDerived(updated),
      message: `Meeting cancelled. ${notice.sent} participant(s) notified.`,
    });
  }

  // ── Create / edit ──
  const check = validateMeeting(b);
  if (!check.ok) return fail('INVALID', 400, { errors: check.errors });

  // The host must be a real, active member — otherwise a meeting can be
  // created in the name of a suspended account that can never start it.
  const { data: host } = await sb.from('membership_members')
    .select('id, full_name, status').eq('id', b.host_id).is('deleted_at', null).maybeSingle();
  if (!host) return fail('INVALID', 400, { errors: { host_id: 'Host not found.' } });
  if (host.status !== 'active')
    return fail('INVALID', 400, { errors: { host_id: `${host.full_name} is not an active member.` } });

  const coHosts = [...new Set((b.co_host_ids || []).map(String))]
    .filter(id => id !== String(b.host_id));   // host is not also a co-host

  const patch = {
    title: String(b.title).trim().slice(0, 160),
    description: txt(b.description),
    agenda: txt(b.agenda),
    meeting_type: b.meeting_type,
    /* Cleared unless the type really is 'other'.
     *
     * Without the else-null branch, an admin who picks "Other", types
     * "Book Launch", then changes their mind and picks "Seminar" leaves the
     * old text sitting in the column. It is invisible in the form and
     * harmless today — until someone writes a report that reads the column
     * without checking the type, and half the seminars are book launches. */
    meeting_type_other: b.meeting_type === 'other'
      ? String(b.meeting_type_other || '').trim().slice(0, 60)
      : null,
    scheduled_at: new Date(b.scheduled_at).toISOString(),
    duration_minutes: Math.min(DURATION_MAX, Math.max(DURATION_MIN, Number(b.duration_minutes) || 60)),
    host_id: b.host_id,
    co_host_ids: coHosts,
    waiting_room_enabled: b.waiting_room_enabled !== false,
    recording_enabled: !!b.recording_enabled,
    chat_enabled: b.chat_enabled !== false,
    screen_share_enabled: b.screen_share_enabled !== false,
    join_before_host: !!b.join_before_host,
  };

  /* Announce on the website (home page Virtual Hall + Feed). Only sent when the
   * form says so, so an older client leaves the stored choice alone. Interviews
   * are never shown publicly regardless — see lib/meetingsPublic.js. */
  if (b.show_on_website !== undefined) patch.show_on_website = b.show_on_website !== false;

  /* Passcode. Hashed, never stored or returned in the clear — a meeting
   * password is often a string the member uses elsewhere, and the admin table
   * is read by more people than the meeting is attended by.
   *
   * An empty string means "remove it"; undefined means "leave it alone", so
   * editing the agenda does not silently drop the passcode. */
  if (b.password !== undefined) {
    const pw = String(b.password || '').trim();
    patch.password_hash = pw ? await bcrypt.hash(pw, 10) : null;
  }

  let row;
  if (b.id) {
    const { data: before } = await sb.from('meetings').select('*').eq('id', b.id).maybeSingle();
    if (!before) return fail('NOT_FOUND', 404, { message: 'Meeting not found.' });

    const { data, error } = await withoutMissingPublicColumn(patch,
      () => sb.from('meetings').update(patch).eq('id', b.id).select('*').single());
    if (error) {
      const typeHint = typeMigrationHint(error);
      return fail('SAVE_FAILED', 500, {
        message: typeHint || 'Could not save.',
        detail: error.message, hint: typeHint ? undefined : HINT,
      });
    }
    row = data;

    // Only announce a move if the time actually moved. An admin fixing a typo
    // in the agenda must not send 293 people a "rescheduled" notice.
    const moved = new Date(before.scheduled_at).getTime() !== new Date(row.scheduled_at).getTime();
    if (moved) await notifyMeeting(row, 'rescheduled');

    await logAudit({
      action: 'MEETING_UPDATED', actor: admin?.username || 'admin',
      details: row.title.slice(0, 200), ip: clientIp(req),
    });
  } else {
    patch.status = 'scheduled';
    patch.room_id = newRoomId();
    patch.provider = 'livekit';
    patch.created_by = admin?.username || 'admin';

    const { data, error } = await withoutMissingPublicColumn(patch,
      () => sb.from('meetings').insert(patch).select('*').single());
    if (error) {
      const typeHint = typeMigrationHint(error);
      return fail('SAVE_FAILED', 500, {
        message: typeHint || 'Could not create.',
        detail: error.message, hint: typeHint ? undefined : HINT,
      });
    }
    row = data;

    await logAudit({
      action: 'MEETING_CREATED', actor: admin?.username || 'admin',
      details: `${row.meeting_type}: ${row.title}`.slice(0, 200), ip: clientIp(req),
    });
  }

  /* Invitations.
   *
   * The host and co-hosts are always on the list, in their own capacity, so a
   * host never has to be invited to their own meeting and can never be left
   * off it by an admin who forgot. */
  let invited = { added: 0 }, notice = { sent: 0 };
  const targets = Array.isArray(b.audience) ? b.audience : [];
  const explicit = Array.isArray(b.member_ids) ? b.member_ids : [];

  const staff = [
    { id: row.host_id, via: 'host', role: 'host' },
    ...coHosts.map(id => ({ id, via: 'co_host', role: 'co_host' })),
  ];

  /* THE HOST AND CO-HOSTS ARE INVITED EVERY TIME, audience or not.
   *
   * This used to sit inside the `if` below, which only runs when the audience
   * changed or the meeting is new. So editing an existing meeting purely to
   * ADD A CO-HOST wrote them to meetings.co_host_ids and stopped there: they
   * had the powers, because roleInMeeting reads that column — but no
   * participant row. Which meant no invitation email, no place on the
   * participant list, and no line in the attendance report. Present in the
   * room, absent from the record.
   *
   * upsert with ignoreDuplicates, so re-saving a meeting never resets an
   * existing invitation or overwrites someone's accepted status. */
  const staffInvite = await inviteMembers(row.id, staff);
  invited = { added: staffInvite.added || 0 };

  if (targets.length || explicit.length || !b.id) {
    const people = await resolveAudience(targets, explicit);
    // Staff already added above, so they are filtered out here rather than
    // being sent twice with a weaker role.
    const rest = await inviteMembers(row.id,
      people.filter(p => !staff.some(s => String(s.id) === String(p.id))));
    invited = { added: (invited.added || 0) + (rest.added || 0) };

    if (!b.id && invited.added) notice = await notifyMeeting(row, 'created');
  }

  return ok({
    meeting: withDerived(row),
    invited: invited.added,
    notified: notice.sent,
    message: b.id
      ? 'Meeting updated.'
      : `Meeting scheduled. ${invited.added} participant(s) invited, ${notice.sent} notified.`,
  });
}

// ── Delete ─────────────────────────────────────────────────────────────────
export async function DELETE(req) {
  const { admin, res } = await requireAdmin(req); if (res) return res;
  const id = String(new URL(req.url).searchParams.get('id') || '').trim();
  if (!id) return fail('INVALID', 400, { message: 'Missing meeting.' });

  const sb = supabaseAdmin();
  const url = new URL(req.url);
  const force = url.searchParams.get('force') === '1';

  const { data: m } = await sb.from('meetings').select('title, status').eq('id', id).maybeSingle();
  if (!m) return fail('NOT_FOUND', 404, { message: 'Meeting not found.' });

  // A meeting still running is never deletable — people are in the room.
  if (m.status === 'live')
    return fail('IS_LIVE', 409, {
      message: 'This meeting is running. End it first.',
    });

  /* Deleting a meeting that HAPPENED erases its record.
   *
   * The cascade takes the attendance, the minutes and the action items with
   * it — the organisational record of what a committee resolved, which is the
   * reason the meeting was held. So it is a two-step: the first request
   * refuses and reports exactly what would be lost, and only a request that
   * has seen those numbers and says `force` goes through.
   *
   * Not a flat refusal, because that left test meetings stuck in the list
   * forever with no way to clear them. An administrator is allowed to delete
   * their own organisation's data — they are not allowed to do it by accident. */
  const at = async (table) => (await sb.from(table)
    .select('id', { count: 'exact', head: true }).eq('meeting_id', id)).count || 0;

  const [sessions, attendance, minutes, documents, actions] = await Promise.all([
    at('meeting_attendance_sessions'), at('meeting_attendance'),
    at('meeting_minutes'), at('meeting_documents'), at('meeting_action_items'),
  ]);
  const records = sessions + attendance + minutes + documents + actions;

  if (records > 0 && !force) {
    return fail('HAS_RECORD', 409, {
      needs_force: true,
      counts: { attendance, sessions, minutes, documents, action_items: actions },
      message: 'This meeting has a record attached.',
    });
  }

  const { error } = await sb.from('meetings').delete().eq('id', id);
  if (error) return fail('DELETE_FAILED', 500, { message: 'Could not delete.' });

  await logAudit({
    action: 'MEETING_DELETED', actor: admin?.username || 'admin',
    details: m.title?.slice(0, 200), ip: clientIp(req),
  });
  return ok({ message: 'Meeting deleted.' });
}

const txt = (v) => { const s = String(v ?? '').trim(); return s || null; };
