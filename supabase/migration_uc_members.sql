-- ════════════════════════════════════════════════════════════════════════════
--  TNR — Union Council Members (public roster)
--  Run once in the Supabase SQL editor. Safe to run more than once.
--
--  The membership role 'uc_team' is already allowed by chk_member_role, so
--  only the public roster needs widening: leadership_profiles.body has to
--  accept 'uc_team'. UNTIL THIS FILE IS RUN, ASSIGNING A MEMBER TO
--  "UNION COUNCIL MEMBERS" FAILS AT THE DATABASE (the admin screen names this
--  file when that happens).
--
--  Every value already allowed is repeated below — leaving one out would make
--  every existing profile in that body unwritable.
--
--  Reverse (only once no profile uses body 'uc_team'):
--    alter table leadership_profiles drop constraint leadership_profiles_body_check;
--    alter table leadership_profiles add constraint leadership_profiles_body_check
--      check (body in ('advisory','executive','ambassador','country_ambassador'));
-- ════════════════════════════════════════════════════════════════════════════

do $$
declare c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    where rel.relname = 'leadership_profiles'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%body%'
  loop
    execute format('alter table leadership_profiles drop constraint %I', c.conname);
  end loop;
end $$;

alter table leadership_profiles add constraint leadership_profiles_body_check
  check (body in ('advisory', 'executive', 'uc_team', 'ambassador', 'country_ambassador'));

create index if not exists ix_members_uc_team
  on membership_members (role) where role = 'uc_team';
