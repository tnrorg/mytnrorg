-- ── Roundu population statistics ──────────────────────────────────────────
--
-- Versioned population datasets, one row per Union Council per dataset, and
-- an audit trail of every review decision. Publishing a new dataset NEVER
-- overwrites an older one: the older one stays published as history and only
-- stops being the "current" figure.
--
-- Union Councils are NOT duplicated. Each figure row points at TNR's existing
-- master list (membership_union_councils) and also keeps the name exactly as
-- the source document printed it ("Gunji", "Baghardu/Baghicha"), so the page
-- can quote the source faithfully while still linking to TNR's own record.
--
-- Access: the service role only (RLS on, no policies), the same pattern as
-- every other TNR table. Public reads go through /api/public/population, which
-- only ever returns published datasets.
--
-- Safe to run more than once.


-- Local-language name on the existing master record. Optional and additive:
-- nothing else reads or requires it.
alter table membership_union_councils add column if not exists name_local text;

create table if not exists population_datasets (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (length(trim(title)) between 3 and 200),
  reference_year      int  not null check (reference_year between 1900 and 2100),
  classification      text not null check (classification in ('projection', 'census', 'survey')),
  source_organization text not null,
  prepared_by         text,
  prepared_on         date,
  methodology         text not null,
  notes               text,
  -- Supporting documents: [{ "label": "...", "url": "https://..." }]
  documents           jsonb not null default '[]'::jsonb
                      check (jsonb_typeof(documents) = 'array'),
  -- The source's own printed totals, kept so the figures can be checked
  -- against the document and not only against themselves.
  printed_totals      jsonb not null default '{}'::jsonb,
  -- The GIS poster. Shown publicly only when poster_public is true — a poster
  -- is someone's work and is published only once that is authorised.
  poster_url          text,
  poster_public       boolean not null default false,
  boundary_source     text,     -- name of a verified boundary dataset, if one is ever attached

  status              text not null default 'draft'
                      check (status in ('draft', 'submitted', 'published', 'rejected', 'archived')),
  is_current          boolean not null default false,
  review_note         text,

  created_by          uuid,  created_by_name   text,
  submitted_by        uuid,  submitted_by_name text, submitted_at timestamptz,
  reviewed_by         uuid,  reviewed_by_name  text, reviewed_at  timestamptz,
  published_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  -- Only a published dataset can be the current one.
  constraint population_current_is_published check (not is_current or status = 'published')
);

-- At most one current dataset.
create unique index if not exists population_one_current
  on population_datasets ((true)) where is_current;
create index if not exists population_datasets_status on population_datasets (status, reference_year desc);

create table if not exists population_uc_figures (
  id               uuid primary key default gen_random_uuid(),
  dataset_id       uuid not null references population_datasets(id) on delete cascade,
  union_council_id uuid references membership_union_councils(id) on delete set null,
  source_uc_name   text not null check (length(trim(source_uc_name)) between 1 and 120),
  boundary_id      text,     -- id in a verified boundary dataset; null until one exists
  population       int  not null check (population >= 0),
  share_pct        numeric(5,2)  check (share_pct is null or (share_pct >= 0 and share_pct <= 100)),
  area_km2         numeric(10,2) check (area_km2 is null or area_km2 > 0),
  density          numeric(10,2) check (density is null or density >= 0),
  settlements      int  check (settlements is null or settlements >= 0),
  sort_order       int  not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (dataset_id, source_uc_name)
);
create index if not exists population_figures_dataset on population_uc_figures (dataset_id, sort_order);
create index if not exists population_figures_uc on population_uc_figures (union_council_id);

create table if not exists population_dataset_log (
  id          bigserial primary key,
  dataset_id  uuid not null references population_datasets(id) on delete cascade,
  action      text not null,
  admin_id    uuid,
  admin_name  text,
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists population_log_dataset on population_dataset_log (dataset_id, created_at desc);

alter table population_datasets    enable row level security;
alter table population_uc_figures  enable row level security;
alter table population_dataset_log enable row level security;

-- ── Published figures are permanent ────────────────────────────────────────
-- Enforced in the database, not only in the API: once a dataset has been
-- published, its figures and its source description cannot be edited or
-- deleted by anyone, however the request arrives. A correction is a new
-- dataset, which then carries its own history.

create or replace function population_figures_lock() returns trigger
language plpgsql as $$
declare st text;
begin
  select status into st from population_datasets
   where id = coalesce(new.dataset_id, old.dataset_id);
  if st in ('submitted', 'published', 'archived') then
    raise exception 'population figures of a % dataset cannot be changed', st
      using errcode = 'check_violation';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists population_figures_lock on population_uc_figures;
create trigger population_figures_lock
  before insert or update or delete on population_uc_figures
  for each row execute function population_figures_lock();

create or replace function population_dataset_lock() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status in ('published', 'archived') then
      raise exception 'a published population dataset cannot be deleted' using errcode = 'check_violation';
    end if;
    return old;
  end if;
  if old.status in ('published', 'archived') and (
       new.title is distinct from old.title or
       new.reference_year is distinct from old.reference_year or
       new.classification is distinct from old.classification or
       new.source_organization is distinct from old.source_organization or
       new.prepared_by is distinct from old.prepared_by or
       new.prepared_on is distinct from old.prepared_on or
       new.methodology is distinct from old.methodology or
       new.printed_totals is distinct from old.printed_totals or
       new.published_at is distinct from old.published_at) then
    raise exception 'the source description of a published population dataset cannot be changed'
      using errcode = 'check_violation';
  end if;
  -- Once published, the only ways out are "no longer current" and "archived".
  if old.status = 'published' and new.status not in ('published', 'archived') then
    raise exception 'a published population dataset can only be archived' using errcode = 'check_violation';
  end if;
  if old.status = 'archived' and new.status <> 'archived' then
    raise exception 'an archived population dataset stays archived' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists population_dataset_lock on population_datasets;
create trigger population_dataset_lock
  before update or delete on population_datasets
  for each row execute function population_dataset_lock();

-- Publishing: make one dataset current and the previous one history, in one
-- statement so there is never a moment with two current datasets or none.
create or replace function population_publish(p_id uuid, p_admin uuid, p_admin_name text, p_note text)
returns void language plpgsql as $$
begin
  update population_datasets set is_current = false where is_current and id <> p_id;
  update population_datasets
     set status = 'published', is_current = true, published_at = now(),
         reviewed_by = p_admin, reviewed_by_name = p_admin_name, reviewed_at = now(),
         review_note = p_note
   where id = p_id and status = 'submitted';
  if not found then
    raise exception 'dataset % is not awaiting review', p_id using errcode = 'check_violation';
  end if;
  insert into population_dataset_log (dataset_id, action, admin_id, admin_name, note)
  values (p_id, 'published', p_admin, p_admin_name, p_note);
end $$;

-- ── Seed: the TNR Roundu GIS Atlas 2026 ─────────────────────────────────────
-- Transcribed from the atlas poster (lib/population.js → ATLAS_2026 holds the
-- same figures). Projections, not a census. Inserted once; re-running this
-- file changes nothing.

update membership_union_councils set name_local = 'گنجی'
 where upper(trim(name)) = 'UC GUNJI' and name_local is null;

do $$
declare ds uuid;
begin
  if exists (select 1 from population_datasets where title = 'TNR Roundu GIS Atlas 2026' and reference_year = 2026) then
    return;
  end if;

  insert into population_datasets
    (title, reference_year, classification, source_organization, prepared_by, prepared_on,
     methodology, printed_totals, status, created_by_name, submitted_by_name, submitted_at)
  values
    ('TNR Roundu GIS Atlas 2026', 2026, 'projection', 'Tehreek-e-Nojawanan Roundu (TNR)',
     'Dr. Shahid Ali', '2026-11-01',
     'Population figures are projected for 2026 (about 87,500) based on historical census data, '
     'scaled proportionally from the Union Council figures on the Sub-Division Roundu Union Councils map. '
     'They are projections, not a new count. Area is the total mapped area of each Union Council in km². '
     'Density is projected population per km² of total UC area, most of which is rock and ice; measured against '
     'settled and irrigated land only, densities would be far higher. Settlements are the 40 points pinned in '
     'Google Earth. UC boundaries were digitised from the Sub-Division Roundu Union Councils map (approximate); '
     'coordinate system GCS WGS 1984 (EPSG:4326).',
     '{"population": 87500, "area_km2": 1855, "density": 47, "settlements": 40}'::jsonb,
     'draft', 'migration', 'migration', now())
  returning id into ds;

  insert into population_uc_figures
    (dataset_id, union_council_id, source_uc_name, population, share_pct, area_km2, density, settlements, sort_order)
  select ds, uc.id, v.src, v.pop, v.share, v.area, v.dens, v.sett, v.ord
    from (values
      ('Stak',              'UC STAK',            13440, 15.4, 537, 25,  4, 1),
      ('Thowar',            'UC THOWAR',          13310, 15.2, 253, 53,  6, 2),
      ('Gunji',             'UC GUNJI',           12330, 14.1, 192, 64,  3, 3),
      ('Tormik',            'UC TORMIK',          10010, 11.4, 165, 61,  5, 4),
      ('Talu',              'UC TALU',             9260, 10.6, 132, 70,  3, 5),
      ('Harpo/Thorsay',     'UC HARPO/THORSAY',    7500,  8.6,  74, 102, 2, 6),
      ('Bilamik',           'UC BILAMIK',          7280,  8.3,  46, 159, 1, 7),
      ('Baghardu/Baghicha', 'UC BAGORDO/BAGHICA',  7240,  8.3, 195, 37,  8, 8),
      ('Mendi',             'UC MENDI',            7130,  8.1, 261, 27,  8, 9)
    ) as v(src, master, pop, share, area, dens, sett, ord)
    left join membership_union_councils uc on upper(trim(uc.name)) = v.master;

  -- Through the same review path as any later dataset: submitted, then
  -- published, with the log saying it arrived by migration.
  update population_datasets set status = 'submitted' where id = ds;
  insert into population_dataset_log (dataset_id, action, admin_name, note)
  values (ds, 'created', 'migration', 'Imported from the TNR Roundu GIS Atlas 2026 poster.');
  perform population_publish(ds, null, 'migration',
    'Initial import of the atlas figures. 2026 projections based on historical census data.');
end $$;

-- Check after running:
--   select d.title, d.status, d.is_current, sum(f.population), sum(f.area_km2), sum(f.settlements),
--          count(*) filter (where f.union_council_id is null) as unlinked
--     from population_datasets d join population_uc_figures f on f.dataset_id = d.id group by 1,2,3;
--   → TNR Roundu GIS Atlas 2026 | published | t | 87500 | 1855.00 | 40 | 0
