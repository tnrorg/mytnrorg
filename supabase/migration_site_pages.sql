-- ════════════════════════════════════════════════════════════════════════════
--  TNR — Site pages written in the admin panel
--  Run once in the Supabase SQL editor. Safe to run more than once.
--
--  One row per page: History of TNR, Previous Leadership, Literacy / Health /
--  Tourism statistics, Help Centre & FAQs, Privacy Policy, Terms & Conditions,
--  Accessibility. Edited in Admin → Website Content → Site Pages.
--
--  Nothing is seeded: until an admin publishes a page, the website shows the
--  built-in default (Help, Privacy, Terms, Accessibility) or says the page is
--  being prepared (History, Previous Leadership, statistics).
--
--  Access is through the API only (service role); RLS is on with no policies.
--
--  Reverse:  drop table if exists tnr_site_pages;
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists tnr_site_pages (
  slug        text primary key
              check (slug in ('history', 'previous-leadership', 'literacy', 'health', 'tourism',
                              'help', 'privacy', 'terms', 'accessibility')),
  intro       text not null default '' check (char_length(intro) <= 600),
  body        text not null default '' check (char_length(body) <= 20000),
  items       jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  published   boolean not null default false,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

alter table tnr_site_pages enable row level security;
