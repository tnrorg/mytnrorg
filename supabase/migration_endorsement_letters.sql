-- ── Official endorsement letters ──────────────────────────────────────────
--
-- Admin-prepared, signatory-approved letters (endorsements and membership
-- verification letters) issued to members, with private PDF/JPG files, a
-- public verification token, and a full audit trail.
--
-- WHAT IS REUSED, NOT DUPLICATED
--   • members           membership_members (letters point at it; nothing is copied
--                       back into it, and it is never modified by this module)
--   • admin accounts    admin_users (signatories are admin accounts, linked by id)
--   • notifications     membership_notifications (via lib/notify.js)
--   • private storage   the existing private bucket (lib/privateStorage.js)
--   • signature         the certificate's approved signature (certificate_settings)
--                       unless a signatory has their own approved image
--
-- GUARANTEES ENFORCED HERE, NOT ONLY IN THE API
--   • the text of a letter is frozen from the moment it is submitted for review;
--   • an issued letter's reference, snapshot, files and token never change;
--   • issued → revoked is the only way out of "issued"; revoked is final;
--   • references are allocated atomically and never reused (gaps are allowed:
--     a revoked letter keeps its number);
--   • drafts never consume a reference.
--
-- Reversible: supabase/rollback_endorsement_letters.sql removes everything.
-- Safe to run more than once.

-- ── 1. Permission area: "documents" ─────────────────────────────────────────
-- Widen the admin scope whitelist. It also admits 'analytics', which
-- lib/adminScopes.js already offers but the constraint never listed.
do $$
begin
  if to_regclass('public.admin_users') is not null
     and exists (select 1 from information_schema.columns where table_name = 'admin_users' and column_name = 'scopes') then
    if exists (select 1 from pg_constraint where conname = 'admin_users_scopes_valid') then
      alter table admin_users drop constraint admin_users_scopes_valid;
    end if;
    alter table admin_users add constraint admin_users_scopes_valid
      check (scopes <@ array['election','membership','content','opinions','inbox','cec',
                             'opportunities','meetings','analytics','documents']::text[]);
  end if;
end $$;

-- ── 2. Authorised signatories ───────────────────────────────────────────────
-- A signatory is an admin account allowed to approve letters and have their
-- signature applied. Configured by a super admin.
create table if not exists endorsement_signatories (
  id             uuid primary key default gen_random_uuid(),
  admin_user_id  uuid unique,                 -- admin_users.id; null = not yet linked, cannot approve
  display_name   text not null check (length(trim(display_name)) between 2 and 120),
  title          text not null check (length(trim(title)) between 2 and 120),
  org_line       text not null default 'Tehreek-e-Nojawanan Roundu (TNR)',
  signature_url  text,                        -- null = the certificate's approved signature
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ── 3. Templates (versioned; a letter records the version it used) ──────────
create table if not exists endorsement_templates (
  id              uuid primary key default gen_random_uuid(),
  purpose         text not null check (purpose in ('general','employment','scholarship','admission','fellowship',
                                                   'professional','leadership','custom','membership_verification')),
  version         int  not null check (version > 0),
  title           text not null,
  subject         text not null,
  body            text not null check (length(body) <= 6000),
  active          boolean not null default true,
  notes           text,
  created_by_name text,
  created_at      timestamptz not null default now(),
  unique (purpose, version)
);
create unique index if not exists endorsement_templates_one_active on endorsement_templates (purpose) where active;

-- ── 4. Letters ──────────────────────────────────────────────────────────────
create table if not exists endorsement_letters (
  id                    uuid primary key default gen_random_uuid(),
  -- SET NULL, not CASCADE or RESTRICT: an administrator may permanently delete a
  -- member (Membership → Members), and that must keep working; a letter TNR
  -- issued is still a letter TNR issued, so the record survives, verifiable
  -- from member_snapshot. An unissued draft left without a member cannot
  -- proceed (the API refuses it).
  member_id             uuid references membership_members(id) on delete set null,
  purpose               text not null check (purpose in ('general','employment','scholarship','admission','fellowship',
                                                         'professional','leadership','custom','membership_verification')),
  template_id           uuid references endorsement_templates(id) on delete set null,
  template_version      int,

  recipient_org         text,
  opportunity           text,
  subject               text not null default '',
  body                  text not null default '' check (length(body) <= 6000),
  body_edited           boolean not null default false,

  -- Verified details that are NOT on the member record. Recorded on the
  -- letter, never written back to the member.
  father_name           text,
  father_relation       text check (father_relation in ('son','daughter')),
  father_verification   text,
  contribution_details  text,
  contribution_evidence text,
  request_basis         text not null default 'organizational' check (request_basis in ('member_request','organizational')),
  request_note          text,

  internal_notes        text,
  issue_date            date not null default current_date,
  signatory_id          uuid references endorsement_signatories(id) on delete restrict,
  show_name_on_verify   boolean not null default true,

  status                text not null default 'draft'
                        check (status in ('draft','pending_approval','approved','issued','rejected','revoked')),

  reference_no          text unique,
  reference_series      text check (reference_series in ('END','VER')),
  reference_year        int,
  reference_seq         int,

  member_snapshot       jsonb,     -- the member facts printed on the letter, as they were at issue
  signatory_snapshot    jsonb,     -- name, title, signature used
  layout_snapshot       jsonb,     -- the canonical layout the PDF and JPG were drawn from
  content_hash          text,      -- sha256 of the layout snapshot
  verify_token_hash     text unique,

  reissue_of            uuid references endorsement_letters(id) on delete restrict,
  replaced_by           uuid references endorsement_letters(id) on delete set null,

  created_by uuid, created_by_name text,
  submitted_by uuid, submitted_by_name text, submitted_at timestamptz,
  reviewed_by uuid, reviewed_by_name text, reviewed_at timestamptz, review_note text,
  approved_by uuid, approved_by_name text, approved_at timestamptz,
  issued_at             timestamptz,
  notified_at           timestamptz,
  issue_attempts        int not null default 0,
  last_issue_error      text,
  revoked_at            timestamptz,
  revoked_by_name       text,
  revocation_reason     text,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint endorsement_issued_complete check (
    status not in ('issued','revoked') or (reference_no is not null and verify_token_hash is not null and issued_at is not null)),
  constraint endorsement_revoked_reason check (
    status <> 'revoked' or (revoked_at is not null and length(trim(coalesce(revocation_reason,''))) > 0))
);
create index if not exists endorsement_letters_member on endorsement_letters (member_id, status);
create index if not exists endorsement_letters_status on endorsement_letters (status, created_at desc);
create index if not exists endorsement_letters_issued on endorsement_letters (issued_at desc) where issued_at is not null;

-- ── 5. Files ────────────────────────────────────────────────────────────────
create table if not exists endorsement_files (
  id            uuid primary key default gen_random_uuid(),
  letter_id     uuid not null references endorsement_letters(id) on delete restrict,
  format        text not null check (format in ('pdf','jpg')),
  storage_path  text not null,
  content_hash  text not null,     -- sha256 of the file bytes
  bytes         int  not null check (bytes > 0),
  generated_at  timestamptz not null default now(),
  unique (letter_id, format)
);

-- ── 6. Audit trail ──────────────────────────────────────────────────────────
create table if not exists endorsement_audit (
  id           bigserial primary key,
  letter_id    uuid references endorsement_letters(id) on delete set null,
  action       text not null,
  from_status  text,
  to_status    text,
  admin_id     uuid,
  admin_name   text,
  meta         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists endorsement_audit_letter on endorsement_audit (letter_id, created_at desc);
create index if not exists endorsement_audit_time on endorsement_audit (created_at desc);

-- Public verification look-ups (no IP stored, only a salted hash in the API).
create table if not exists endorsement_verifications (
  id          bigserial primary key,
  letter_id   uuid references endorsement_letters(id) on delete set null,
  found       boolean not null,
  status      text,
  created_at  timestamptz not null default now()
);

-- ── 7. Reference counters ───────────────────────────────────────────────────
create table if not exists endorsement_reference_counters (
  series  text not null check (series in ('END','VER')),
  year    int  not null,
  last    int  not null default 0,
  primary key (series, year)
);

alter table endorsement_signatories        enable row level security;
alter table endorsement_templates          enable row level security;
alter table endorsement_letters            enable row level security;
alter table endorsement_files              enable row level security;
alter table endorsement_audit              enable row level security;
alter table endorsement_verifications      enable row level security;
alter table endorsement_reference_counters enable row level security;
-- No policies: only the service role (the server) reads or writes any of
-- these. Members and the public reach letters only through the API routes,
-- which check who is asking.

-- ── 8. Integrity triggers ───────────────────────────────────────────────────
create or replace function endorsement_letters_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status not in ('draft','rejected') or old.reference_no is not null then
      raise exception 'only an unissued draft or rejected letter can be deleted' using errcode = 'check_violation';
    end if;
    return old;
  end if;

  -- Allowed status transitions.
  if new.status is distinct from old.status and not (
       (old.status = 'draft'            and new.status in ('pending_approval')) or
       (old.status = 'rejected'         and new.status in ('draft','pending_approval')) or
       (old.status = 'pending_approval' and new.status in ('draft','approved','rejected')) or
       (old.status = 'approved'         and new.status in ('issued')) or
       (old.status = 'issued'           and new.status in ('revoked'))) then
    raise exception 'letter cannot move from % to %', old.status, new.status using errcode = 'check_violation';
  end if;

  -- The text and its verified facts are frozen once submitted for review.
  if old.status not in ('draft','rejected') and (
       (new.member_id is distinct from old.member_id and new.member_id is not null) or new.purpose is distinct from old.purpose or
       new.recipient_org is distinct from old.recipient_org or new.opportunity is distinct from old.opportunity or
       new.subject is distinct from old.subject or new.body is distinct from old.body or
       new.father_name is distinct from old.father_name or new.father_relation is distinct from old.father_relation or
       new.father_verification is distinct from old.father_verification or
       new.contribution_details is distinct from old.contribution_details or
       new.contribution_evidence is distinct from old.contribution_evidence or
       new.request_basis is distinct from old.request_basis or new.request_note is distinct from old.request_note or
       new.issue_date is distinct from old.issue_date or new.signatory_id is distinct from old.signatory_id or
       new.template_id is distinct from old.template_id or new.show_name_on_verify is distinct from old.show_name_on_verify) then
    raise exception 'the content of a % letter cannot be changed', old.status using errcode = 'check_violation';
  end if;

  -- A reference, once allocated, never changes.
  if old.reference_no is not null and new.reference_no is distinct from old.reference_no then
    raise exception 'a letter reference cannot be changed' using errcode = 'check_violation';
  end if;

  -- What was issued stays exactly as issued.
  if old.status in ('issued','revoked') and (
       new.layout_snapshot is distinct from old.layout_snapshot or new.content_hash is distinct from old.content_hash or
       new.verify_token_hash is distinct from old.verify_token_hash or new.member_snapshot is distinct from old.member_snapshot or
       new.signatory_snapshot is distinct from old.signatory_snapshot or new.issued_at is distinct from old.issued_at or
       new.approved_by is distinct from old.approved_by or new.approved_at is distinct from old.approved_at) then
    raise exception 'an issued letter cannot be altered; reissue it instead' using errcode = 'check_violation';
  end if;
  if old.status = 'revoked' and (new.revoked_at is distinct from old.revoked_at or new.revocation_reason is distinct from old.revocation_reason) then
    raise exception 'a revocation is final' using errcode = 'check_violation';
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists endorsement_letters_guard on endorsement_letters;
create trigger endorsement_letters_guard before update or delete on endorsement_letters
  for each row execute function endorsement_letters_guard();

create or replace function endorsement_files_guard() returns trigger
language plpgsql as $$
declare st text;
begin
  select status into st from endorsement_letters where id = coalesce(new.letter_id, old.letter_id);
  if st in ('issued','revoked') then
    raise exception 'the files of an issued letter cannot be changed' using errcode = 'check_violation';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

drop trigger if exists endorsement_files_guard on endorsement_files;
create trigger endorsement_files_guard before insert or update or delete on endorsement_files
  for each row execute function endorsement_files_guard();

-- Templates: a version, once written, is kept as written. Editing a template
-- means adding a new version; only `active` may change on an old one.
create or replace function endorsement_templates_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from endorsement_letters where template_id = old.id) then
      raise exception 'a template used by a letter cannot be deleted' using errcode = 'check_violation';
    end if;
    return old;
  end if;
  if new.title is distinct from old.title or new.subject is distinct from old.subject or new.body is distinct from old.body
     or new.purpose is distinct from old.purpose or new.version is distinct from old.version then
    raise exception 'template versions are immutable; add a new version' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists endorsement_templates_guard on endorsement_templates;
create trigger endorsement_templates_guard before update or delete on endorsement_templates
  for each row execute function endorsement_templates_guard();

-- ── 9. Atomic reference allocation ─────────────────────────────────────────
-- Idempotent: a letter that already has a reference gets the same one back.
-- Only an approved letter can be given one, so drafts never consume numbers.
create or replace function endorsement_allocate_reference(p_id uuid) returns text
language plpgsql as $$
declare
  l endorsement_letters%rowtype;
  ser text; yr int; seq int; ref text;
begin
  select * into l from endorsement_letters where id = p_id for update;
  if not found then raise exception 'letter % not found', p_id using errcode = 'no_data_found'; end if;
  if l.reference_no is not null then return l.reference_no; end if;
  if l.status <> 'approved' then
    raise exception 'a reference is allocated only to an approved letter (this one is %)', l.status using errcode = 'check_violation';
  end if;
  ser := case when l.purpose = 'membership_verification' then 'VER' else 'END' end;
  yr  := extract(year from l.issue_date)::int;
  insert into endorsement_reference_counters (series, year, last) values (ser, yr, 1)
    on conflict (series, year) do update set last = endorsement_reference_counters.last + 1
    returning last into seq;
  ref := 'TNR/CEC/' || ser || '/' || yr || '/' || lpad(seq::text, 4, '0');
  update endorsement_letters set reference_no = ref, reference_series = ser, reference_year = yr, reference_seq = seq
   where id = p_id;
  return ref;
end $$;

-- ── 10. Seeds ───────────────────────────────────────────────────────────────
-- Version 1 of each template — the wording in the brief, with the clause
-- rules of lib/endorsements.js. Generated from that file so the two match.
insert into endorsement_templates (purpose, version, title, subject, body)
select v.* from (values
    ('general', 1, 'Official Letter of Endorsement', 'Letter of Endorsement – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('employment', 1, 'Official Letter of Endorsement', 'Letter of Endorsement for Employment – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('scholarship', 1, 'Official Letter of Endorsement', 'Letter of Endorsement for Scholarship – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('admission', 1, 'Official Letter of Endorsement', 'Letter of Endorsement for University Admission – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('fellowship', 1, 'Official Letter of Endorsement', 'Letter of Endorsement for Fellowship / Internship – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('professional', 1, 'Official Letter of Endorsement', 'Letter of Endorsement for Professional Development – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('leadership', 1, 'Official Letter of Endorsement', 'Letter of Endorsement for Leadership / Volunteer Programme – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('custom', 1, 'Official Letter of Endorsement', 'Letter of Endorsement – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.

{{contribution_paragraph}}

Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.

This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique document reference number and QR code.'),
    ('membership_verification', 1, 'Membership Verification Letter', 'Membership Verification – {{name}} (Membership ID: {{membership_id}})',
     'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of **Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**{{member_since_clause}}, and is currently in good standing.

This letter confirms membership only. It is not an endorsement or recommendation by TNR for any purpose.

This letter is issued {{basis}}. For verification, please refer to the unique document reference number and QR code.')

) as v(purpose, version, title, subject, body)
where not exists (select 1 from endorsement_templates t where t.purpose = v.purpose);

-- The President as a signatory, NOT yet linked to an admin account, so no one
-- can approve until a super admin links it (Admin → Documents → Endorsement
-- Letters → Templates & Signatories).
insert into endorsement_signatories (display_name, title, org_line)
select 'Engr. Yasub Akhunzada', 'President', 'Tehreek-e-Nojawanan Roundu (TNR)'
where not exists (select 1 from endorsement_signatories);
