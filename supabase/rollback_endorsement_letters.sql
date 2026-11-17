-- Reverses supabase/migration_endorsement_letters.sql.
--
-- WARNING: deletes every endorsement letter record, its audit trail and its
-- file index. The PDF/JPG files in private storage (folder endorsements/) are
-- NOT deleted by this script; remove them from the bucket separately if
-- intended. Take a backup first.

drop trigger if exists endorsement_files_guard on endorsement_files;
drop trigger if exists endorsement_letters_guard on endorsement_letters;
drop trigger if exists endorsement_templates_guard on endorsement_templates;
drop function if exists endorsement_allocate_reference(uuid);
drop function if exists endorsement_files_guard();
drop function if exists endorsement_letters_guard();
drop function if exists endorsement_templates_guard();
drop table if exists endorsement_verifications;
drop table if exists endorsement_audit;
drop table if exists endorsement_files;
drop table if exists endorsement_letters;
drop table if exists endorsement_templates;
drop table if exists endorsement_signatories;
drop table if exists endorsement_reference_counters;

-- Remove the 'documents' area from any admin that held it, then restore the
-- previous whitelist (keeping 'analytics', which the app already uses).
do $$
begin
  if to_regclass('public.admin_users') is not null
     and exists (select 1 from information_schema.columns where table_name = 'admin_users' and column_name = 'scopes') then
    update admin_users set scopes = array_remove(scopes, 'documents') where 'documents' = any(scopes);
    alter table admin_users drop constraint if exists admin_users_scopes_valid;
    alter table admin_users add constraint admin_users_scopes_valid
      check (scopes <@ array['election','membership','content','opinions','inbox','cec',
                             'opportunities','meetings','analytics']::text[]);
  end if;
end $$;
