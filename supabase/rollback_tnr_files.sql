-- Reverses supabase/migration_tnr_files.sql.
-- WARNING: deletes the file index. The files themselves stay in the private
-- storage bucket under files/ — remove them there separately if intended.
drop table if exists tnr_file_audit;
drop table if exists tnr_files;
