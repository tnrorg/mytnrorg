/* ── TNR initiatives: shared vocabulary ──────────────────────────────────────
 *
 * The six initiatives in the site's Initiatives menu. Fixed keys (they are
 * also the database CHECK list in supabase/migration_initiatives.sql); the
 * TEXT of each page is written by an admin and stored in tnr_initiatives.
 *
 * Each initiative also says which existing data belongs to it, so its page
 * fills itself from records TNR already keeps rather than from invented copy:
 *   areas       — membership contribution areas (lib/membership/options.js)
 *                 → "N members want to help here"
 *   oppCategories — opportunity categories (lib/opportunities.js)
 *                 → open opportunities listed on the page
 */
export const INITIATIVES = [
  {
    slug: 'education', title: 'Education & Scholarships', icon: 'GraduationCap',
    tagline: 'Guidance, scholarships and learning support for students.',
    areas: ['Education and Scholarships', 'Career Guidance and Mentorship'],
    oppCategories: ['Scholarship', 'Fellowship', 'Research Opportunity'],
  },
  {
    slug: 'youth', title: 'Youth Development', icon: 'Sprout',
    tagline: 'Building confidence, skills and civic responsibility.',
    areas: ['Youth Development', 'Skills Development', 'Sports and Cultural Activities'],
    oppCategories: ['Training', 'Mentorship', 'Leadership Program', 'Internship'],
  },
  {
    slug: 'welfare', title: 'Community Welfare', icon: 'HeartHandshake',
    tagline: 'Relief, support and welfare rooted in our villages.',
    areas: ['Community Welfare', 'Volunteer and Relief Work', 'Environmental Protection'],
    oppCategories: [],
  },
  {
    slug: 'health', title: 'Health Awareness', icon: 'HeartPulse',
    tagline: 'Campaigns and awareness on community health.',
    areas: ['Health and Awareness'],
    oppCategories: [],
  },
  {
    slug: 'women', title: 'Women Empowerment', icon: 'Sparkles',
    tagline: 'Creating space, voice and opportunity for women.',
    areas: ['Women Empowerment'],
    oppCategories: [],
  },
  {
    slug: 'projects', title: 'Projects & Impact', icon: 'FolderKanban',
    tagline: 'Projects TNR has carried out, and what they achieved.',
    areas: [],
    oppCategories: [],
    /* TNR's OWN projects — entered and published by an admin in
       Admin → Initiatives. The government development schemes on Roundu
       Statistics (tnr_projects) are deliberately NOT shown here: those are
       not TNR's work. */
    itemLabel: 'Projects',
  },
];

export const INITIATIVE_SLUGS = INITIATIVES.map(i => i.slug);
export const initiativeBySlug = (s) => INITIATIVES.find(i => i.slug === s) || null;

export const LIMITS = {
  tagline: 200, about: 6000, focusItem: 160, focusCount: 12, contact: 600,
  title: 160, description: 4000, location: 160,
};

const str = (v) => String(v ?? '').trim();

/** The editable text of an initiative, cleaned. Returns { row, errors }. */
export function cleanInitiative(b = {}) {
  const errors = {};
  const tagline = str(b.tagline);
  const about = str(b.about);
  const contact_note = str(b.contact_note);
  const focus = (Array.isArray(b.focus) ? b.focus : String(b.focus || '').split('\n'))
    .map(str).filter(Boolean);
  if (tagline.length > LIMITS.tagline) errors.tagline = `Keep the tagline under ${LIMITS.tagline} characters.`;
  if (about.length > LIMITS.about) errors.about = `Keep this under ${LIMITS.about} characters.`;
  if (focus.length > LIMITS.focusCount) errors.focus = `Up to ${LIMITS.focusCount} points.`;
  if (focus.some(x => x.length > LIMITS.focusItem)) errors.focus = `Keep each point under ${LIMITS.focusItem} characters.`;
  if (contact_note.length > LIMITS.contact) errors.contact_note = `Keep this under ${LIMITS.contact} characters.`;
  return { row: { tagline, about, focus, contact_note }, errors };
}

/** An activity (programme, event, drive), cleaned. Returns { row, errors }. */
export function cleanActivity(b = {}) {
  const errors = {};
  const title = str(b.title);
  const description = str(b.description);
  const location = str(b.location);
  const link_url = str(b.link_url) || null;
  // A date column may come back as YYYY-MM-DD or as a full timestamp.
  const activity_date = str(b.activity_date).slice(0, 10) || null;
  if (title.length < 3) errors.title = 'Give the activity a title.';
  else if (title.length > LIMITS.title) errors.title = `Keep the title under ${LIMITS.title} characters.`;
  if (description.length > LIMITS.description) errors.description = `Keep this under ${LIMITS.description} characters.`;
  if (location.length > LIMITS.location) errors.location = `Keep this under ${LIMITS.location} characters.`;
  if (link_url && !/^https?:\/\/\S+$/i.test(link_url)) errors.link_url = 'Links must start with http:// or https://';
  if (activity_date && !/^\d{4}-\d{2}-\d{2}$/.test(activity_date)) errors.activity_date = 'Pick a date.';
  return {
    row: { title, description, location, link_url, activity_date, published: b.published === true },
    errors,
  };
}

/** Paragraphs from stored text. */
export const paragraphs = (t) => String(t || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
