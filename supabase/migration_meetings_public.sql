-- ════════════════════════════════════════════════════════════════════════════
--  TNR — Show Virtual Hall meetings on the website and in the Feed
--  Run once in the Supabase SQL editor. Safe to run more than once.
--
--  Adds meetings.show_on_website. When true, an upcoming or live meeting is
--  announced on the home page ("Virtual Hall") and in the Feed — title, type,
--  time and length only. Interviews are never shown, whatever this says.
--  Clicking it sends members to My Meetings (signing in first if needed);
--  joining is still controlled by invitations, the waiting room and passcode.
--
--  Default TRUE, so meetings already scheduled appear straight away. Untick
--  "Show on the website and Feed" in the meeting editor to hide one.
--
--  Reverse:
--    alter table meetings drop column if exists show_on_website;
-- ════════════════════════════════════════════════════════════════════════════

alter table public.meetings
  add column if not exists show_on_website boolean not null default true;

create index if not exists ix_meetings_public
  on public.meetings (scheduled_at)
  where show_on_website and status in ('scheduled', 'live');
