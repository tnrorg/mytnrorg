-- Contact line (website · email) at the bottom of the Membership Certificate
-- and every official letter. Editable under Admin → Membership → Certificate
-- Template. Safe to run more than once; reverse with:
--   alter table certificate_settings drop column if exists contact_website,
--     drop column if exists contact_email, drop column if exists show_contact;
alter table certificate_settings add column if not exists contact_website text not null default 'www.mytnr.org';
alter table certificate_settings add column if not exists contact_email   text not null default 'info@mytnr.org';
alter table certificate_settings add column if not exists show_contact    boolean not null default true;
