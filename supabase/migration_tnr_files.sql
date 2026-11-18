-- ── TNR Files — the organisation's private file library (admin only) ───────
--
-- Any file type (PDF, images, Word, Excel, PowerPoint, ZIP, audio, video …),
-- with an optional topic, document date and notes. Files live in the PRIVATE
-- storage bucket (the same one used for CNIC images and issued letters);
-- admins reach them only through short-lived signed links.
--
-- Deleting moves a file to Trash (deleted_at). Only a super admin can delete
-- permanently, which removes the stored file as well.
--
-- Reversible: supabase/rollback_tnr_files.sql. Safe to run more than once.

create table if not exists tnr_files (
  id               uuid primary key default gen_random_uuid(),
  title            text not null check (length(trim(title)) between 1 and 200),
  original_name    text not null,
  storage_path     text not null unique check (storage_path like 'files/%'),
  mime_type        text,
  extension        text,
  size_bytes       bigint not null check (size_bytes >= 0),
  topic            text check (topic is null or length(trim(topic)) between 1 and 80),
  document_date    date,
  notes            text check (notes is null or length(notes) <= 2000),
  uploaded_by      uuid,
  uploaded_by_name text,
  updated_by_name  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,
  deleted_by_name  text
);
create index if not exists tnr_files_live  on tnr_files (created_at desc) where deleted_at is null;
create index if not exists tnr_files_topic on tnr_files (lower(topic)) where deleted_at is null;
create index if not exists tnr_files_date  on tnr_files (document_date desc) where deleted_at is null;

create table if not exists tnr_file_audit (
  id         bigserial primary key,
  file_id    uuid,
  action     text not null,
  admin_name text,
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists tnr_file_audit_file on tnr_file_audit (file_id, created_at desc);

alter table tnr_files      enable row level security;
alter table tnr_file_audit enable row level security;
-- No policies: only the server (service role) touches these tables.
