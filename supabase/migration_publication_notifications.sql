-- ════════════════════════════════════════════════════════════════════════════
-- TNR — Notifications for newly published content
-- ════════════════════════════════════════════════════════════════════════════
--
-- Requires: migration_membership_phase2.sql (membership_notifications).
-- Safe to run more than once. Changes no existing rows. Rollback at the end.
--
-- WHAT THIS ADDS
--
-- One record per PUBLICATION — "news post X went live", "opinion Y was
-- approved" — and, from it, one row per eligible member in the EXISTING
-- membership_notifications table. There is no second notification system:
-- the member portal's Notifications page, its badge and its "mark as read"
-- all keep working, and now also show these.
--
-- WHY IT CANNOT DOUBLE-NOTIFY
--
--   1. tnr_publication_events is UNIQUE on (kind, ref_id). A piece of content
--      is announced once in its life. Re-saving it, editing it, unpublishing
--      and publishing again, or the admin's browser retrying the request all
--      hit the same row and do nothing.
--   2. membership_notifications gets UNIQUE (member_id, event_id). Even a
--      delivery that crashes half way and is run again cannot give anyone a
--      second copy.
--   3. Delivery claims each event with FOR UPDATE SKIP LOCKED, so two requests
--      arriving together cannot both deliver it.
--
-- WHY DRAFTS NEVER NOTIFY
--
-- Nothing here watches tables. An event is recorded only by the server code
-- that has JUST successfully published something (lib/publicationEvents.js),
-- after the database accepted the change. A draft, a failed save, an edit or a
-- rejected submission never reaches that code.
--
-- SCHEDULED CONTENT
--
-- A news post scheduled for Friday is recorded on Monday with
-- deliver_after = Friday, and nobody hears of it until then. Delivery of due
-- events runs whenever a member's badge is refreshed (a cheap indexed check),
-- so it goes out within a minute or so of the scheduled time with no cron job.
--
-- WITHDRAWN CONTENT
--
-- Unpublishing or deleting sets withdrawn_at. The public list stops showing it
-- and members' unread counts stop counting it. Nothing is deleted, so putting
-- the piece back makes its notification visible again — without sending it a
-- second time.
--
-- ACCESS
--
-- Row Level Security is ON with no policies: deny-all for the anon and
-- authenticated roles. TNR members sign in with the site's own token, not
-- Supabase Auth, so an auth.uid() policy could never match anyone; every read
-- and write goes through the server, which checks the member's session first.
-- The functions are SECURITY INVOKER and execute is revoked from the public
-- roles for the same reason.
-- ════════════════════════════════════════════════════════════════════════════

begin;

-- ── 1. The publication record ───────────────────────────────────────────────
create table if not exists tnr_publication_events (
  id             uuid primary key default gen_random_uuid(),
  kind           text not null check (kind in
                   ('news', 'announcement', 'event', 'opinion', 'opportunity',
                    'scholarship', 'success_story', 'update')),
  ref_id         text not null,
  title          text not null check (char_length(title) between 1 and 200),
  body           text check (body is null or char_length(body) <= 400),
  link           text not null,              -- the public page
  member_link    text,                       -- a better page for signed-in members, if any
  category       text not null default 'general',
  -- Who receives it. 'members' = every member who can sign in.
  --   'university:<id>' = members mapped to that university
  --   'role:<key>'      = members holding that role
  -- New audiences are added in tnr_deliver_due_events below, not by callers.
  audience       text not null default 'members'
                   check (audience = 'members' or audience ~ '^(university|role):[A-Za-z0-9_\-]+$'),
  is_public      boolean not null default true,  -- shown to signed-out visitors too
  exclude_member uuid,                           -- e.g. the author of an opinion
  deliver_after  timestamptz not null default now(),
  delivered_at   timestamptz,
  recipients     integer,
  withdrawn_at   timestamptz,
  created_at     timestamptz not null default now(),
  unique (kind, ref_id)
);

create index if not exists idx_tpe_due
  on tnr_publication_events (deliver_after) where delivered_at is null;
create index if not exists idx_tpe_public
  on tnr_publication_events (deliver_after desc) where is_public and withdrawn_at is null;

alter table tnr_publication_events enable row level security;

-- ── 2. Link the existing notifications to it ────────────────────────────────
alter table membership_notifications add column if not exists event_id uuid
  references tnr_publication_events(id) on delete cascade;

create unique index if not exists uq_mn_member_event
  on membership_notifications (member_id, event_id) where event_id is not null;
-- Newest first, per member — the list and its pagination.
create index if not exists idx_mn_member_created
  on membership_notifications (member_id, created_at desc);
-- The badge: unread rows only, so the count reads a handful of index entries.
create index if not exists idx_mn_member_unread
  on membership_notifications (member_id) where read_at is null;

-- ── 3. Deliver every event that is due ──────────────────────────────────────
create or replace function tnr_deliver_due_events()
returns integer
language plpgsql
as $$
declare
  ev     record;
  n      integer;
  total  integer := 0;
  target text;
begin
  for ev in
    select * from tnr_publication_events
     where delivered_at is null and withdrawn_at is null and deliver_after <= now()
     order by deliver_after
     for update skip locked
  loop
    target := split_part(ev.audience, ':', 2);

    /* Dated when the content went live — or when it was recorded, if a post
       was published with a back-dated time — so it sorts where a member would
       expect to find it: at the top when it is new.

       One INSERT … SELECT per audience shape. Separate statements on purpose:
       PL/pgSQL plans each statement the first time it runs, so the university
       branch — which needs the university columns — is never even planned on
       a database that has not added them yet. */
    if ev.audience = 'members' then
      insert into membership_notifications (member_id, title, body, link, category, event_id, created_at)
      select m.id, ev.title, ev.body, coalesce(ev.member_link, ev.link), ev.category, ev.id, greatest(ev.deliver_after, ev.created_at)
        from membership_members m
       where m.status in ('approved', 'active') and m.deleted_at is null
         and (ev.exclude_member is null or m.id <> ev.exclude_member)
      on conflict (member_id, event_id) where event_id is not null do nothing;

    elsif ev.audience like 'university:%' then
      insert into membership_notifications (member_id, title, body, link, category, event_id, created_at)
      select m.id, ev.title, ev.body, coalesce(ev.member_link, ev.link), ev.category, ev.id, greatest(ev.deliver_after, ev.created_at)
        from membership_members m
       where m.status in ('approved', 'active') and m.deleted_at is null
         and m.university_id = target
         and (ev.exclude_member is null or m.id <> ev.exclude_member)
      on conflict (member_id, event_id) where event_id is not null do nothing;

    elsif ev.audience like 'role:%' then
      insert into membership_notifications (member_id, title, body, link, category, event_id, created_at)
      select m.id, ev.title, ev.body, coalesce(ev.member_link, ev.link), ev.category, ev.id, greatest(ev.deliver_after, ev.created_at)
        from membership_members m
       where m.status in ('approved', 'active') and m.deleted_at is null
         and m.role = target
         and (ev.exclude_member is null or m.id <> ev.exclude_member)
      on conflict (member_id, event_id) where event_id is not null do nothing;
    end if;

    get diagnostics n = row_count;
    update tnr_publication_events set delivered_at = now(), recipients = n where id = ev.id;
    total := total + n;
  end loop;
  return total;
end;
$$;

-- ── 4. Record a publication (and deliver it if it is due) ────────────────────
-- Returns the event id when this call created it, NULL when the content had
-- already been announced — the caller can tell a first publication from a
-- repeat, and a repeat changes nothing.
create or replace function tnr_record_publication(
  p_kind text, p_ref_id text, p_title text, p_body text, p_link text,
  p_member_link text default null, p_category text default 'general',
  p_audience text default 'members', p_is_public boolean default true,
  p_exclude_member uuid default null, p_deliver_after timestamptz default null
) returns uuid
language plpgsql
as $$
declare v_id uuid;
begin
  insert into tnr_publication_events
    (kind, ref_id, title, body, link, member_link, category, audience, is_public,
     exclude_member, deliver_after)
  values
    (p_kind, p_ref_id, left(p_title, 200), left(p_body, 400), p_link, p_member_link,
     coalesce(p_category, 'general'), coalesce(p_audience, 'members'), coalesce(p_is_public, true),
     p_exclude_member, coalesce(p_deliver_after, now()))
  on conflict (kind, ref_id) do nothing
  returning id into v_id;

  if v_id is null then
    -- Already announced. If it had been withdrawn, it is live again: show the
    -- existing notification again rather than sending a new one.
    update tnr_publication_events set withdrawn_at = null
     where kind = p_kind and ref_id = p_ref_id and withdrawn_at is not null;
    return null;
  end if;

  perform tnr_deliver_due_events();
  return v_id;
end;
$$;

-- ── 5. Withdraw (unpublish / delete) ────────────────────────────────────────
create or replace function tnr_withdraw_publication(p_kind text, p_ref_id text)
returns void
language sql
as $$
  update tnr_publication_events set withdrawn_at = now()
   where kind = p_kind and ref_id = p_ref_id and withdrawn_at is null;
$$;

-- ── 6. A member's unread count ──────────────────────────────────────────────
-- Delivers anything that has just fallen due first, so a scheduled post's
-- notification arrives with the next badge refresh. Withdrawn content does
-- not count.
create or replace function tnr_member_unread_count(p_member uuid)
returns integer
language plpgsql
as $$
declare c integer;
begin
  perform tnr_deliver_due_events();
  select count(*) into c
    from membership_notifications n
    left join tnr_publication_events e on e.id = n.event_id
   where n.member_id = p_member and n.read_at is null
     and (n.event_id is null or e.withdrawn_at is null);
  return c;
end;
$$;

-- Only the server (service role) calls these.
revoke all on function tnr_deliver_due_events() from public, anon, authenticated;
revoke all on function tnr_record_publication(text, text, text, text, text, text, text, text, boolean, uuid, timestamptz) from public, anon, authenticated;
revoke all on function tnr_withdraw_publication(text, text) from public, anon, authenticated;
revoke all on function tnr_member_unread_count(uuid) from public, anon, authenticated;

commit;

-- ════════════════════════════════════════════════════════════════════════════
-- ROLLBACK (run by hand if ever needed). Removes only what this file added;
-- notifications created from publications are removed with their events.
--
--   begin;
--   drop function if exists tnr_member_unread_count(uuid);
--   drop function if exists tnr_withdraw_publication(text, text);
--   drop function if exists tnr_record_publication(text, text, text, text, text, text, text, text, boolean, uuid, timestamptz);
--   drop function if exists tnr_deliver_due_events();
--   drop index if exists idx_mn_member_unread;
--   drop index if exists idx_mn_member_created;
--   drop index if exists uq_mn_member_event;
--   delete from membership_notifications where event_id is not null;
--   alter table membership_notifications drop column if exists event_id;
--   drop table if exists tnr_publication_events;
--   commit;
-- ════════════════════════════════════════════════════════════════════════════
