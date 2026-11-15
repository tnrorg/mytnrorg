-- ════════════════════════════════════════════════════════════════════════════
-- TNR — Feed engagement: Like, Comment, Share, Report
-- ════════════════════════════════════════════════════════════════════════════
--
-- Requires: migration_opinion_likes.sql, migration_opinion_comments.sql and
-- migration_opinion_comment_replies.sql (counts for opinions read from them).
-- Safe to run more than once. Changes no existing rows. Rollback at the end.
--
-- WHAT IS NEW, AND WHAT IS NOT
--
-- Opinions already have likes (opinion_likes) and comments (opinion_comments),
-- used by every opinion's own page. They are NOT copied here: an opinion's
-- likes and comments in the feed are those same rows, so the feed and the
-- article can never disagree.
--
-- Everything else in the feed — news (events and announcements are news
-- posts), success stories and opportunities (scholarships among them) — gets
-- the same two things, in two new tables keyed by (content_type, content_id):
--
--   feed_reactions   one like per person per item — members by id, visitors by
--                    a hashed browser key (UNIQUE either way, so a double tap
--                    or a retried request can never count twice)
--   feed_comments    comments, with one level of replies, owner edits and
--                    soft deletes — the same rules as opinion comments
--
-- And, for every type including opinions:
--
--   feed_comment_reports   members reporting a comment (once each)
--   feed_shares            share actions people actually took on this site
--   feed_moderation_log    every hide / restore / dismissal, by whom, and why
--
-- MODERATION POLICY: post-moderation, the policy TNR's opinion comments
-- already follow. A member's comment appears at once under their real name;
-- reports go to a review queue; a moderator can hide it. Hidden comments stop
-- counting and stop showing, but are kept, with who hid them and why. The
-- status column also allows 'pending' and 'rejected' so the policy can move to
-- pre-moderation later without another table change.
--
-- WHY NO FOREIGN KEY TO THE CONTENT
--
-- One table serves three content tables, and Postgres cannot point one column
-- at three. Instead: every write is checked by the server against the real
-- content (it must exist and be public right now), content_type is a closed
-- list, and when a news post, story or opportunity is deleted its likes,
-- comments, reports and shares are deleted with it by the triggers below.
--
-- ACCESS
--
-- RLS on, no policies: deny-all for the public roles, as every other TNR
-- table. Members sign in with the site's own token, not Supabase Auth, so all
-- access is through the server, which checks the session first.
-- ════════════════════════════════════════════════════════════════════════════

begin;

-- ── Likes ───────────────────────────────────────────────────────────────────
-- ANYONE MAY LIKE, signed in or not — the same rule opinion likes follow.
--   A member is recorded by id.
--   A visitor is recorded by a keyed hash of a random key their browser keeps
--   (never the raw key), so their likes count but can never be named.
-- One like each either way: two partial unique indexes, one per identity,
-- because NULL never equals NULL in a plain unique constraint.
create table if not exists feed_reactions (
  id           uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('news', 'story', 'opportunity')),
  content_id   uuid not null,
  member_id    uuid references membership_members(id) on delete cascade,
  anon_key     text,
  ip_hash      text,                         -- hashed; only to slow down bulk liking
  created_at   timestamptz not null default now()
);
-- Upgrading a database where the first version of this file was already run:
-- that version allowed members only.
alter table feed_reactions alter column member_id drop not null;
alter table feed_reactions add column if not exists anon_key text;
alter table feed_reactions add column if not exists ip_hash text;
alter table feed_reactions drop constraint if exists feed_reactions_content_type_content_id_member_id_key;
alter table feed_reactions drop constraint if exists feed_reactions_content_type_check;
alter table feed_reactions add constraint feed_reactions_content_type_check
  check (content_type in ('news', 'story', 'opportunity'));
alter table feed_reactions drop constraint if exists feed_reactions_one_identity;
alter table feed_reactions add constraint feed_reactions_one_identity check (
  (member_id is not null and anon_key is null) or (member_id is null and anon_key is not null));

create unique index if not exists uq_feed_reactions_member
  on feed_reactions (content_type, content_id, member_id) where member_id is not null;
create unique index if not exists uq_feed_reactions_anon
  on feed_reactions (content_type, content_id, anon_key) where anon_key is not null;
create index if not exists idx_feed_reactions_item on feed_reactions (content_type, content_id);
create index if not exists idx_feed_reactions_member on feed_reactions (member_id, created_at desc);
create index if not exists idx_feed_reactions_ip on feed_reactions (ip_hash, created_at);
alter table feed_reactions enable row level security;

-- ── Comments ────────────────────────────────────────────────────────────────
create table if not exists feed_comments (
  id           uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('news', 'story', 'opportunity')),
  content_id   uuid not null,
  member_id    uuid not null references membership_members(id) on delete cascade,
  -- One level only: a reply points at a top-level comment, never at a reply.
  -- The server flattens deeper replies to the root, as opinion comments do.
  parent_id    uuid references feed_comments(id) on delete cascade,
  body         text not null check (length(btrim(body)) between 2 and 2000),
  status       text not null default 'approved'
                 check (status in ('approved', 'pending', 'rejected', 'hidden')),
  edited_at    timestamptz,
  deleted_at   timestamptz,                  -- removed by its writer
  deleted_by   text,
  moderated_by text,                         -- admin username, for hidden/rejected
  moderated_at timestamptz,
  moderation_reason text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- The thread: live comments for one item, in order.
create index if not exists idx_feed_comments_thread
  on feed_comments (content_type, content_id, created_at)
  where deleted_at is null and status = 'approved';
create index if not exists idx_feed_comments_parent
  on feed_comments (parent_id, created_at) where deleted_at is null;
-- The flood check in the API: one member's recent comments.
create index if not exists idx_feed_comments_member on feed_comments (member_id, created_at desc);
-- The moderators' "recent comments" list.
create index if not exists idx_feed_comments_recent on feed_comments (created_at desc);
alter table feed_comments enable row level security;

-- ── Reports ─────────────────────────────────────────────────────────────────
-- source says which table the comment lives in: 'feed' (feed_comments) or
-- 'opinion' (opinion_comments). One report per member per comment.
create table if not exists feed_comment_reports (
  id           uuid primary key default gen_random_uuid(),
  source       text not null check (source in ('feed', 'opinion')),
  comment_id   uuid not null,
  member_id    uuid not null references membership_members(id) on delete cascade,
  reason       text not null check (reason in ('spam', 'abuse', 'harassment', 'misinformation', 'privacy', 'other')),
  note         text check (note is null or char_length(note) <= 500),
  status       text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  resolved_by  text,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  unique (source, comment_id, member_id)
);
create index if not exists idx_feed_reports_open
  on feed_comment_reports (created_at desc) where status = 'open';
create index if not exists idx_feed_reports_comment on feed_comment_reports (source, comment_id);
alter table feed_comment_reports enable row level security;

-- ── Shares ──────────────────────────────────────────────────────────────────
-- A row means someone on this site took a share action: chose WhatsApp or
-- Facebook (the share window opened), copied the link, or finished the
-- phone's own share sheet. It does NOT mean anyone received or read it, and
-- the site never says so. One per person per item per channel per day, so
-- tapping Copy five times is one share.
create table if not exists feed_shares (
  id           uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('news', 'story', 'opportunity', 'opinion')),
  content_id   uuid not null,
  channel      text not null check (channel in ('whatsapp', 'facebook', 'copy', 'native')),
  actor_hash   text not null,                -- hashed member id or browser key, never raw
  day          date not null default current_date,
  created_at   timestamptz not null default now(),
  unique (content_type, content_id, channel, actor_hash, day)
);
create index if not exists idx_feed_shares_item on feed_shares (content_type, content_id);
alter table feed_shares enable row level security;

-- ── Moderation record ───────────────────────────────────────────────────────
create table if not exists feed_moderation_log (
  id          uuid primary key default gen_random_uuid(),
  source      text not null check (source in ('feed', 'opinion')),
  comment_id  uuid not null,
  action      text not null check (action in ('hide', 'restore', 'dismiss_reports')),
  actor       text not null,
  reason      text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_feed_modlog_comment on feed_moderation_log (source, comment_id, created_at desc);
alter table feed_moderation_log enable row level security;

-- ── Counts for many items at once ───────────────────────────────────────────
-- The feed asks for every card on screen in ONE call. Opinions are counted
-- from their own tables; everything else from the tables above. Only live
-- comments count: hidden, pending, rejected and deleted ones do not.
create or replace function tnr_engagement_counts(p_types text[], p_ids uuid[])
returns table (content_type text, content_id uuid, likes integer, comments integer, shares integer)
language sql stable
as $$
  with items as (
    select t as content_type, i as content_id
      from unnest(p_types, p_ids) as u(t, i)
  )
  select it.content_type, it.content_id,
    case when it.content_type = 'opinion'
      then (select count(*) from opinion_likes l where l.opinion_id = it.content_id)
      else (select count(*) from feed_reactions r
             where r.content_type = it.content_type and r.content_id = it.content_id)
    end::int,
    case when it.content_type = 'opinion'
      then (select count(*) from opinion_comments c
             where c.opinion_id = it.content_id and c.deleted_at is null)
      else (select count(*) from feed_comments c
             where c.content_type = it.content_type and c.content_id = it.content_id
               and c.deleted_at is null and c.status = 'approved')
    end::int,
    (select count(*) from feed_shares s
      where s.content_type = it.content_type and s.content_id = it.content_id)::int
  from items it;
$$;

revoke all on function tnr_engagement_counts(text[], uuid[]) from public, anon, authenticated;

-- ── Deleting content deletes its engagement ─────────────────────────────────
create or replace function tnr_feed_engagement_cleanup() returns trigger
language plpgsql
as $$
declare t text := tg_argv[0];
begin
  delete from feed_comment_reports r
   using feed_comments c
   where r.source = 'feed' and r.comment_id = c.id
     and c.content_type = t and c.content_id = old.id;
  delete from feed_comments  where content_type = t and content_id = old.id;
  delete from feed_reactions where content_type = t and content_id = old.id;
  delete from feed_shares    where content_type = t and content_id = old.id;
  return old;
end;
$$;

do $$
begin
  if to_regclass('public.news_posts') is not null then
    drop trigger if exists trg_news_engagement_cleanup on news_posts;
    create trigger trg_news_engagement_cleanup after delete on news_posts
      for each row execute function tnr_feed_engagement_cleanup('news');
  end if;
  if to_regclass('public.success_stories') is not null then
    drop trigger if exists trg_story_engagement_cleanup on success_stories;
    create trigger trg_story_engagement_cleanup after delete on success_stories
      for each row execute function tnr_feed_engagement_cleanup('story');
  end if;
  if to_regclass('public.opportunities') is not null then
    drop trigger if exists trg_opportunity_engagement_cleanup on opportunities;
    create trigger trg_opportunity_engagement_cleanup after delete on opportunities
      for each row execute function tnr_feed_engagement_cleanup('opportunity');
  end if;
  -- Opinions: their likes and comments already cascade; shares and reports do not.
  if to_regclass('public.opinions') is not null then
    drop trigger if exists trg_opinion_engagement_cleanup on opinions;
    create trigger trg_opinion_engagement_cleanup after delete on opinions
      for each row execute function tnr_feed_engagement_cleanup('opinion');
  end if;
end $$;

commit;

-- ════════════════════════════════════════════════════════════════════════════
-- ROLLBACK (by hand, if ever needed). Removes only what this file added.
--
--   begin;
--   drop trigger if exists trg_news_engagement_cleanup on news_posts;
--   drop trigger if exists trg_story_engagement_cleanup on success_stories;
--   drop trigger if exists trg_opportunity_engagement_cleanup on opportunities;
--   drop trigger if exists trg_opinion_engagement_cleanup on opinions;
--   drop function if exists tnr_feed_engagement_cleanup();
--   drop function if exists tnr_engagement_counts(text[], uuid[]);
--   drop table if exists feed_moderation_log, feed_shares, feed_comment_reports,
--                        feed_comments, feed_reactions;
--   commit;
-- ════════════════════════════════════════════════════════════════════════════
