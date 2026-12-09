-- Data Backup (Admin → Data Backup).
--
-- One read-only function that tells the backup screen what there is to back
-- up: every table in the public schema with its primary key, listed parents
-- first so a restore can load them in order, and where each sequence stands.
-- It returns names and numbers only — no row of any table.
--
-- The table list is read from the database itself rather than kept in the
-- code, so a table added by a later migration is included without anyone
-- having to remember to add it to a list.
--
-- Only the server's service role may call it. Safe to run more than once.

create or replace function public.tnr_backup_manifest()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  remaining text[];
  placed    text[] := '{}';
  batch     text[];
  result    jsonb;
  seqs      jsonb := '[]'::jsonb;
  s         record;
  v         bigint;
  called    boolean;
begin
  select array_agg(c.relname::text order by c.relname) into remaining
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r';

  -- Parents before children: keep taking the tables whose foreign keys all
  -- point at tables already taken.
  loop
    exit when remaining is null or cardinality(remaining) = 0;

    select array_agg(t order by t) into batch
    from unnest(remaining) as t
    where not exists (
      select 1
      from pg_constraint k
      join pg_class child   on child.oid  = k.conrelid
      join pg_namespace cn  on cn.oid     = child.relnamespace
      join pg_class parent  on parent.oid = k.confrelid
      join pg_namespace pn  on pn.oid     = parent.relnamespace
      where k.contype = 'f'
        and cn.nspname = 'public' and child.relname = t
        and pn.nspname = 'public'
        and parent.relname <> t
        and parent.relname <> all (placed)
    );

    -- Tables that reference each other in a circle: take what is left as it is.
    if batch is null then batch := remaining; end if;

    placed := placed || batch;
    select array_agg(t) into remaining from unnest(remaining) as t where t <> all (batch);
  end loop;

  -- Each sequence's own state. Read from the sequence itself: the catalog view
  -- shows nothing for a sequence that was positioned with setval() but has not
  -- handed out a number since, and that is exactly the state after a restore.
  for s in
    select c.relname::text as name
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S'
    order by c.relname
  loop
    execute format('select last_value, is_called from public.%I', s.name) into v, called;
    seqs := seqs || jsonb_build_object('name', s.name, 'last_value', v, 'is_called', called);
  end loop;

  select jsonb_build_object(
    'tables', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'name', p.t,
          'pk', coalesce((
            select jsonb_agg(a.attname order by array_position(i.indkey::int[], a.attnum::int))
            from pg_index i
            join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
            where i.indrelid = format('public.%I', p.t)::regclass and i.indisprimary
          ), '[]'::jsonb)
        ) order by p.ord)
      from unnest(placed) with ordinality as p(t, ord)
    ), '[]'::jsonb),
    'sequences', seqs
  ) into result;

  return result;
end
$$;

revoke all on function public.tnr_backup_manifest() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.tnr_backup_manifest() from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on function public.tnr_backup_manifest() from authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.tnr_backup_manifest() to service_role;
  end if;
end
$$;
