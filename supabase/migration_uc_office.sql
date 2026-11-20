-- ════════════════════════════════════════════════════════════════════════════
--  TNR — UC Coordinator & Village Focal Person (VFP) management
--  Run once in the Supabase SQL editor, AFTER migration_areas.sql.
--  Safe to run more than once.
--
--  HIERARCHY   CEC / Super Admin → UC Coordinator → Village Focal Person → members
--
--  WHAT THIS ADDS
--   1. membership_members.union_council_id / village_id — stable links to the
--      official masters (membership_union_councils / membership_villages),
--      resolved automatically from the names members chose on the form, and
--      re-resolved whenever an admin adds or renames a council or village.
--   2. uc_coordinator_assignments — who coordinates which Union Council.
--      Portal access comes from an ACTIVE row here, never from the
--      membership type a person picked on the form.
--   3. vfp_nominations / vfp_appointments — a coordinator nominates, only a
--      Super Admin approves (tnr_vfp_decide, one transaction). ONE active VFP
--      per village, enforced by a unique index.
--   4. uc_tasks (+ assignees, updates) — Admin → coordinator and
--      coordinator → VFP tasks with a review step before "completed".
--   5. uc_issues, uc_reports, uc_activities, uc_announcements.
--
--  ACCESS: every read and write goes through the API with the service role;
--  RLS is on with no policies (deny-all), like every other TNR table. The
--  API derives a person's UC or village from these tables on every request,
--  never from IDs the browser sends.
--
--  Reverse (drops the module's data):
--    drop function if exists tnr_vfp_decide(uuid, text, text, text);
--    drop table if exists uc_announcements, uc_activities, uc_reports, uc_issues,
--      uc_task_updates, uc_task_assignees, uc_tasks, vfp_appointments,
--      vfp_nominations, uc_coordinator_assignments;
--    alter table membership_members drop column if exists union_council_id,
--      drop column if exists village_id;
-- ════════════════════════════════════════════════════════════════════════════

-- ── 0. Area names → one comparable key ─────────────────────────────────────
-- Mirrors lib/membership/areaName.js areaKey(): spacing and case only.
create or replace function tnr_area_key(t text) returns text
language sql immutable as $$
  select lower(btrim(regexp_replace(regexp_replace(regexp_replace(
           coalesce(t, ''), '\s+', ' ', 'g'), '\s*/\s*', '/', 'g'), '\s*-\s*', '-', 'g')))
$$;

-- ── 1. Members → official council and village ──────────────────────────────
alter table membership_members
  add column if not exists union_council_id uuid references membership_union_councils(id) on delete set null,
  add column if not exists village_id       uuid references membership_villages(id) on delete set null;
create index if not exists idx_mm_uc_id      on membership_members (union_council_id, status);
create index if not exists idx_mm_village_id on membership_members (village_id, status);

/* Resolve one member's names to IDs. The council is matched by name; the
   village by name WITHIN that council. With no council recorded, a village
   is linked only if its name is unique across all councils — guessing
   between two villages of the same name would put a member in the wrong
   place. */
create or replace function tnr_resolve_area(p_uc text, p_village text,
  out uc_id uuid, out village_id uuid)
language plpgsql stable as $$
declare n int;
begin
  uc_id := null; village_id := null;
  if tnr_area_key(p_uc) <> '' then
    select u.id into uc_id from membership_union_councils u
     where tnr_area_key(u.name) = tnr_area_key(p_uc) limit 1;
  end if;
  if tnr_area_key(p_village) <> '' then
    if uc_id is not null then
      select v.id into village_id from membership_villages v
       where v.union_council_id = uc_id and tnr_area_key(v.name) = tnr_area_key(p_village) limit 1;
    else
      select count(*) into n from membership_villages v where tnr_area_key(v.name) = tnr_area_key(p_village);
      if n = 1 then
        select v.id, v.union_council_id into village_id, uc_id from membership_villages v
         where tnr_area_key(v.name) = tnr_area_key(p_village);
      end if;
    end if;
  end if;
end $$;

/* On insert, and whenever the NAMES change, re-link. An admin who sets the IDs
   directly without changing the names (a correction) is left alone. */
create or replace function tnr_member_area_trg() returns trigger
language plpgsql as $$
declare r record;
begin
  if tg_op = 'INSERT'
     or new.union_council is distinct from old.union_council
     or new.village is distinct from old.village then
    select * into r from tnr_resolve_area(new.union_council, new.village);
    new.union_council_id := r.uc_id;
    new.village_id := r.village_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_member_area on membership_members;
create trigger trg_member_area before insert or update of union_council, village
  on membership_members for each row execute function tnr_member_area_trg();

/* Members who could not be linked are re-tried when an admin adds or renames
   a council or village, so fixing the master list fixes the members too. */
create or replace function tnr_relink_members() returns int
language plpgsql as $$
declare n int;
begin
  with c as (
    select m.id, r.uc_id, r.village_id
      from membership_members m
      cross join lateral tnr_resolve_area(m.union_council, m.village) r
     where (m.union_council_id is null and coalesce(btrim(m.union_council), '') <> '')
        or (m.village_id is null and coalesce(btrim(m.village), '') <> '')
  )
  update membership_members m set union_council_id = coalesce(c.uc_id, m.union_council_id),
                                  village_id = coalesce(c.village_id, m.village_id)
    from c where m.id = c.id and (c.uc_id is not null or c.village_id is not null);
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function tnr_relink_members_trg() returns trigger
language plpgsql as $$ begin perform tnr_relink_members(); return null; end $$;
drop trigger if exists trg_relink_uc on membership_union_councils;
create trigger trg_relink_uc after insert or update of name on membership_union_councils
  for each statement execute function tnr_relink_members_trg();
drop trigger if exists trg_relink_village on membership_villages;
create trigger trg_relink_village after insert or update of name, union_council_id on membership_villages
  for each statement execute function tnr_relink_members_trg();

-- Backfill everyone once.
update membership_members m set union_council_id = r.uc_id, village_id = r.village_id
  from membership_members x cross join lateral tnr_resolve_area(x.union_council, x.village) r
 where m.id = x.id and (m.union_council_id is null or m.village_id is null);

-- ── 2. UC Coordinator assignments ──────────────────────────────────────────
create table if not exists uc_coordinator_assignments (
  id               uuid primary key default gen_random_uuid(),
  member_id        uuid not null references membership_members(id) on delete cascade,
  union_council_id uuid not null references membership_union_councils(id) on delete cascade,
  designation      text not null default 'coordinator'
                   check (designation in ('coordinator', 'deputy_coordinator', 'team_member')),
  status           text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  appointed_on     date not null default current_date,
  expires_on       date,
  notes            text not null default '' check (char_length(notes) <= 1000),
  appointed_by     text not null,
  ended_at         timestamptz,
  ended_by         text,
  end_reason       text,
  created_at       timestamptz not null default now()
);
create unique index if not exists uq_uc_assign_active
  on uc_coordinator_assignments (member_id, union_council_id) where status = 'active';
create index if not exists ix_uc_assign_uc on uc_coordinator_assignments (union_council_id, status);
create index if not exists ix_uc_assign_member on uc_coordinator_assignments (member_id, status);

-- ── 3. VFP nominations and appointments ────────────────────────────────────
create table if not exists vfp_nominations (
  id                 uuid primary key default gen_random_uuid(),
  kind               text not null default 'appointment'
                     check (kind in ('appointment', 'replacement', 'revocation')),
  member_id          uuid not null references membership_members(id) on delete cascade,
  union_council_id   uuid not null references membership_union_councils(id) on delete cascade,
  village_id         uuid not null references membership_villages(id) on delete cascade,
  replaces_appointment_id uuid,
  reason             text not null check (char_length(reason) between 10 and 2000),
  details            text not null default '' check (char_length(details) <= 2000),
  nominated_by       uuid references membership_members(id) on delete set null,  -- coordinator
  nominated_by_admin text,                                                        -- or an admin
  status             text not null default 'pending'
                     check (status in ('pending', 'clarification', 'approved', 'rejected', 'withdrawn')),
  review_note        text,
  reviewed_by        text,
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
-- One open request per village at a time.
create unique index if not exists uq_vfp_nom_open
  on vfp_nominations (village_id) where status in ('pending', 'clarification');
create index if not exists ix_vfp_nom_status on vfp_nominations (status, created_at desc);
create index if not exists ix_vfp_nom_uc on vfp_nominations (union_council_id, created_at desc);

create table if not exists vfp_appointments (
  id               uuid primary key default gen_random_uuid(),
  member_id        uuid not null references membership_members(id) on delete cascade,
  union_council_id uuid not null references membership_union_councils(id) on delete cascade,
  village_id       uuid not null references membership_villages(id) on delete cascade,
  nomination_id    uuid references vfp_nominations(id) on delete set null,
  status           text not null default 'active' check (status in ('active', 'revoked', 'replaced')),
  approved_by      text not null,
  appointed_at     timestamptz not null default now(),
  ended_at         timestamptz,
  ended_by         text,
  end_reason       text
);
-- THE rule: never two active VFPs for one village, and one village per VFP.
create unique index if not exists uq_vfp_active_village on vfp_appointments (village_id) where status = 'active';
create unique index if not exists uq_vfp_active_member  on vfp_appointments (member_id)  where status = 'active';
create index if not exists ix_vfp_uc on vfp_appointments (union_council_id, status);

/* The Super Admin's decision, in ONE transaction.
   p_decision: 'approve' | 'reject' | 'clarify'. Re-checks everything at the
   moment of approval — the member may have been suspended, or moved village,
   since the nomination was written. Raises a short code the API translates. */
create or replace function tnr_vfp_decide(p_nomination uuid, p_decision text, p_actor text, p_note text default null)
returns uuid
language plpgsql as $$
declare
  n   vfp_nominations%rowtype;
  m   record;
  v   record;
  cur vfp_appointments%rowtype;
  new_id uuid;
begin
  select * into n from vfp_nominations where id = p_nomination for update;
  if not found then raise exception 'NOMINATION_NOT_FOUND'; end if;
  if n.status not in ('pending', 'clarification') then raise exception 'NOT_OPEN'; end if;

  if p_decision = 'reject' then
    if coalesce(btrim(p_note), '') = '' then raise exception 'REASON_REQUIRED'; end if;
    update vfp_nominations set status = 'rejected', review_note = p_note, reviewed_by = p_actor,
      reviewed_at = now(), updated_at = now() where id = n.id;
    return null;
  elsif p_decision = 'clarify' then
    if coalesce(btrim(p_note), '') = '' then raise exception 'REASON_REQUIRED'; end if;
    update vfp_nominations set status = 'clarification', review_note = p_note, reviewed_by = p_actor,
      reviewed_at = now(), updated_at = now() where id = n.id;
    return null;
  elsif p_decision <> 'approve' then
    raise exception 'BAD_DECISION';
  end if;

  select id, union_council_id into v from membership_villages where id = n.village_id;
  if not found or v.union_council_id <> n.union_council_id then raise exception 'VILLAGE_NOT_IN_UC'; end if;

  select * into cur from vfp_appointments where village_id = n.village_id and status = 'active' for update;

  if n.kind = 'revocation' then
    if not found or cur.member_id <> n.member_id then raise exception 'NO_ACTIVE_VFP'; end if;
    update vfp_appointments set status = 'revoked', ended_at = now(), ended_by = p_actor,
      end_reason = coalesce(p_note, 'Revocation approved') where id = cur.id;
    update vfp_nominations set status = 'approved', review_note = p_note, reviewed_by = p_actor,
      reviewed_at = now(), updated_at = now() where id = n.id;
    return cur.id;
  end if;

  select id, status, village_id, deleted_at into m from membership_members where id = n.member_id;
  if not found or m.deleted_at is not null or m.status not in ('approved', 'active') then
    raise exception 'MEMBER_NOT_ELIGIBLE';
  end if;
  if m.village_id is distinct from n.village_id then raise exception 'MEMBER_NOT_IN_VILLAGE'; end if;

  if cur.id is not null then
    if n.kind <> 'replacement' then raise exception 'VILLAGE_HAS_VFP'; end if;
    update vfp_appointments set status = 'replaced', ended_at = now(), ended_by = p_actor,
      end_reason = 'Replaced by an approved nomination' where id = cur.id;
  end if;

  if exists (select 1 from vfp_appointments where member_id = n.member_id and status = 'active') then
    raise exception 'MEMBER_ALREADY_VFP';
  end if;

  insert into vfp_appointments (member_id, union_council_id, village_id, nomination_id, approved_by)
  values (n.member_id, n.union_council_id, n.village_id, n.id, p_actor)
  returning id into new_id;

  update vfp_nominations set status = 'approved', review_note = p_note, reviewed_by = p_actor,
    reviewed_at = now(), updated_at = now() where id = n.id;
  return new_id;
end $$;

-- ── 4. Tasks ───────────────────────────────────────────────────────────────
-- level 'uc':      Admin/CEC → UC Coordinator(s).   Reviewed by an admin.
-- level 'village': UC Coordinator → the village VFP. Reviewed by that UC's coordinator.
create table if not exists uc_tasks (
  id               uuid primary key default gen_random_uuid(),
  level            text not null check (level in ('uc', 'village')),
  union_council_id uuid not null references membership_union_councils(id) on delete cascade,
  village_id       uuid references membership_villages(id) on delete set null,
  title            text not null check (char_length(title) between 3 and 160),
  description      text not null default '' check (char_length(description) <= 4000),
  category         text not null,
  priority         text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  start_date       date,
  due_date         date,
  deliverables     text not null default '' check (char_length(deliverables) <= 2000),
  checklist        jsonb not null default '[]'::jsonb,
  resource_url     text check (resource_url is null or resource_url ~* '^https://'),
  status           text not null default 'assigned'
                   check (status in ('assigned', 'in_progress', 'pending_review', 'completed', 'returned', 'cancelled')),
  created_by_admin text,
  created_by_member uuid references membership_members(id) on delete set null,
  completed_at     timestamptz,
  approved_by      text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (level = 'uc' or village_id is not null)
);
create index if not exists ix_uc_tasks_uc on uc_tasks (union_council_id, level, status);
create index if not exists ix_uc_tasks_village on uc_tasks (village_id, status);

create table if not exists uc_task_assignees (
  task_id    uuid not null references uc_tasks(id) on delete cascade,
  member_id  uuid not null references membership_members(id) on delete cascade,
  assignment_type text not null default 'individual' check (assignment_type in ('individual', 'team')),
  primary key (task_id, member_id)
);
create index if not exists ix_uc_task_assignee on uc_task_assignees (member_id);

create table if not exists uc_task_updates (
  id           uuid primary key default gen_random_uuid(),
  task_id      uuid not null references uc_tasks(id) on delete cascade,
  kind         text not null check (kind in ('start', 'progress', 'submit', 'approve', 'return', 'cancel', 'reopen')),
  note         text not null default '' check (char_length(note) <= 3000),
  evidence_url text check (evidence_url is null or evidence_url ~* '^https://'),
  actor_member uuid references membership_members(id) on delete set null,
  actor_admin  text,
  status_after text not null,
  created_at   timestamptz not null default now()
);
create index if not exists ix_uc_task_updates on uc_task_updates (task_id, created_at);

-- ── 5. Community issues ────────────────────────────────────────────────────
create table if not exists uc_issues (
  id               uuid primary key default gen_random_uuid(),
  union_council_id uuid not null references membership_union_councils(id) on delete cascade,
  village_id       uuid references membership_villages(id) on delete set null,
  category         text not null,
  title            text not null check (char_length(title) between 3 and 160),
  description      text not null check (char_length(description) between 10 and 4000),
  evidence_url     text check (evidence_url is null or evidence_url ~* '^https://'),
  reported_by      uuid references membership_members(id) on delete set null,
  status           text not null default 'submitted'
                   check (status in ('submitted', 'under_review', 'forwarded', 'resolved', 'closed')),
  coordinator_note text,
  admin_note       text,
  forwarded_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists ix_uc_issues on uc_issues (union_council_id, status, created_at desc);

-- ── 6. Monthly reports ─────────────────────────────────────────────────────
-- kind 'village': written by the VFP, reviewed by the UC Coordinator.
-- kind 'uc':      written by the UC Coordinator, reviewed by Admin/CEC.
create table if not exists uc_reports (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('village', 'uc')),
  union_council_id uuid not null references membership_union_councils(id) on delete cascade,
  village_id       uuid references membership_villages(id) on delete set null,
  period           text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  author_id        uuid references membership_members(id) on delete set null,
  content          jsonb not null default '{}'::jsonb,
  status           text not null default 'submitted' check (status in ('submitted', 'accepted', 'returned')),
  review_note      text,
  reviewed_by      text,
  reviewed_at      timestamptz,
  submitted_at     timestamptz not null default now(),
  check (kind = 'uc' or village_id is not null)
);
create unique index if not exists uq_uc_report_period
  on uc_reports (kind, union_council_id, coalesce(village_id, '00000000-0000-0000-0000-000000000000'::uuid), period);

-- ── 7. Activities (meetings held, awareness drives, member follow-ups) ─────
create table if not exists uc_activities (
  id               uuid primary key default gen_random_uuid(),
  union_council_id uuid not null references membership_union_councils(id) on delete cascade,
  village_id       uuid references membership_villages(id) on delete set null,
  kind             text not null,
  title            text not null check (char_length(title) between 3 and 160),
  activity_date    date not null,
  attendance       int check (attendance is null or attendance between 0 and 100000),
  notes            text not null default '' check (char_length(notes) <= 3000),
  member_id        uuid references membership_members(id) on delete set null,   -- a follow-up with one member
  recorded_by      uuid references membership_members(id) on delete set null,
  created_at       timestamptz not null default now()
);
create index if not exists ix_uc_activities on uc_activities (union_council_id, activity_date desc);

-- ── 8. UC announcements (coordinator → VFPs / members of the UC) ───────────
create table if not exists uc_announcements (
  id               uuid primary key default gen_random_uuid(),
  union_council_id uuid not null references membership_union_councils(id) on delete cascade,
  audience         text not null check (audience in ('vfps', 'members')),
  title            text not null check (char_length(title) between 3 and 160),
  body             text not null check (char_length(body) between 3 and 2000),
  author_id        uuid references membership_members(id) on delete set null,
  created_at       timestamptz not null default now()
);
create index if not exists ix_uc_announcements on uc_announcements (union_council_id, created_at desc);

alter table uc_coordinator_assignments enable row level security;
alter table vfp_nominations            enable row level security;
alter table vfp_appointments           enable row level security;
alter table uc_tasks                   enable row level security;
alter table uc_task_assignees          enable row level security;
alter table uc_task_updates            enable row level security;
alter table uc_issues                  enable row level security;
alter table uc_reports                 enable row level security;
alter table uc_activities              enable row level security;
alter table uc_announcements           enable row level security;
