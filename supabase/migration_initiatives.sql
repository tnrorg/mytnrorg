-- ════════════════════════════════════════════════════════════════════════════
--  TNR — Initiatives (Education, Youth, Welfare, Health, Women, Projects)
--  Run once in the Supabase SQL editor. Safe to run more than once.
--
--  tnr_initiatives            one row per initiative: the page text an admin
--                             writes (about, focus points, cover image).
--  tnr_initiative_activities  programmes, events and drives under an
--                             initiative. Public only when `published`.
--
--  Access is through the API only (service role); RLS is on with no
--  policies, like every other TNR table.
--
--  Reverse:
--    drop table if exists tnr_initiative_activities;
--    drop table if exists tnr_initiatives;
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists tnr_initiatives (
  slug          text primary key
                check (slug in ('education', 'youth', 'welfare', 'health', 'women', 'projects')),
  title         text not null,
  tagline       text not null default '',          -- one line under the title
  about         text not null default '',          -- the page's main text (paragraphs)
  focus         jsonb not null default '[]'::jsonb, -- "What we do" points
  cover_url     text,
  contact_note  text not null default '',          -- how to get involved / who to contact
  updated_at    timestamptz not null default now(),
  updated_by    text
);

/* Seeded with the wording already on the site (the home page's "Our Core
   Areas"). Nothing else is invented: `about` and `focus` start empty and the
   page says so until an admin writes them. `on conflict do nothing`, so a
   re-run never overwrites text an admin has edited. */
insert into tnr_initiatives (slug, title, tagline) values
  ('education', 'Education & Scholarships', 'Guidance, scholarships and learning support for students.'),
  ('youth',     'Youth Development',        'Building confidence, skills and civic responsibility.'),
  ('welfare',   'Community Welfare',        'Relief, support and welfare rooted in our villages.'),
  ('health',    'Health Awareness',         'Campaigns and awareness on community health.'),
  ('women',     'Women Empowerment',        'Creating space, voice and opportunity for women.'),
  ('projects',  'Projects & Impact',        'Projects TNR has carried out, and what they achieved.')
on conflict (slug) do nothing;

-- Projects & Impact shows TNR's own projects only (not Roundu Statistics).
-- If the earlier seed line is still there unedited, correct it.
update tnr_initiatives
   set tagline = 'Projects TNR has carried out, and what they achieved.'
 where slug = 'projects'
   and tagline = 'Development work across Roundu, and what it has achieved.';

create table if not exists tnr_initiative_activities (
  id               uuid primary key default gen_random_uuid(),
  initiative_slug  text not null references tnr_initiatives(slug) on delete cascade,
  title            text not null check (char_length(title) between 3 and 160),
  description      text not null default '' check (char_length(description) <= 4000),
  activity_date    date,
  location         text not null default '' check (char_length(location) <= 160),
  image_url        text,
  link_url         text check (link_url is null or link_url ~* '^https?://'),
  published        boolean not null default false,
  created_by       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists ix_initiative_activities_public
  on tnr_initiative_activities (initiative_slug, published, activity_date desc nulls last);

alter table tnr_initiatives           enable row level security;
alter table tnr_initiative_activities enable row level security;
