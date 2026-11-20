/* ── TNR site pages written in the admin panel ──────────────────────────────
 *
 * The pages that hold TNR's own words or figures — its history, past office
 * bearers, district statistics, FAQs and the legal pages — are edited in
 * Admin → Website Content → Site Pages and stored in tnr_site_pages.
 *
 * NOTHING ABOUT TNR IS INVENTED HERE. Where the content can only come from
 * TNR (history, previous leadership, literacy/health/tourism figures) the page
 * says plainly that it is being prepared until an admin publishes it.
 *
 * Four pages describe how THIS WEBSITE works — Help & FAQs, Privacy,
 * Terms and Accessibility — and ship with a default text written from what
 * the site actually does. It is shown until an admin publishes their own
 * version, and the editor can load it as a starting point.
 *
 * `kind` decides what the list of items on the page is:
 *   timeline  { year, title, text }
 *   people    { name, designation, term, photo_url, note }
 *   figures   { label, value, year, source }
 *   faq       { q, a }
 *   text      (no items)
 *
 * Safe on the client — no secrets, no server-only imports.
 */

export const SITE_PAGES = [
  { slug: 'history', path: '/about/history', title: 'History of TNR', eyebrow: 'About TNR', kind: 'timeline',
    lead: 'How Tehreek-e-Naujawanan Roundu began, and the milestones since.' },
  { slug: 'previous-leadership', path: '/about/previous-leadership', title: 'Previous Leadership', eyebrow: 'Leadership', kind: 'people',
    lead: 'Office bearers who have served TNR in earlier terms.' },
  { slug: 'literacy', path: '/statistics/literacy', title: 'Literacy Rate', eyebrow: 'Roundu Statistics', kind: 'figures',
    lead: 'Literacy across Roundu, from official and verified sources.' },
  { slug: 'health', path: '/statistics/health', title: 'Health Statistics', eyebrow: 'Roundu Statistics', kind: 'figures',
    lead: 'Health facilities and indicators for Roundu, from official and verified sources.' },
  { slug: 'tourism', path: '/statistics/tourism', title: 'Tourism Statistics', eyebrow: 'Roundu Statistics', kind: 'figures',
    lead: 'Visitors, sites and tourism in Roundu, from official and verified sources.' },
  { slug: 'help', path: '/help', title: 'Help Centre & FAQs', eyebrow: 'Contact', kind: 'faq',
    lead: 'Answers to the questions members and visitors ask most often.' },
  { slug: 'privacy', path: '/legal/privacy', title: 'Privacy Policy', eyebrow: 'Legal', kind: 'text',
    lead: 'What information this website collects, why, and who can see it.' },
  { slug: 'terms', path: '/legal/terms', title: 'Terms & Conditions', eyebrow: 'Legal', kind: 'text',
    lead: 'The terms for using the TNR website and member portal.' },
  { slug: 'accessibility', path: '/legal/accessibility', title: 'Accessibility', eyebrow: 'Legal', kind: 'text',
    lead: 'How this website is built to be usable by everyone, and how to tell us when it is not.' },
];

export const SITE_PAGE_SLUGS = SITE_PAGES.map(p => p.slug);
export const sitePageBySlug = (s) => SITE_PAGES.find(p => p.slug === s) || null;

export const ITEM_FIELDS = {
  timeline: ['year', 'title', 'text'],
  people: ['name', 'designation', 'term', 'photo_url', 'note'],
  figures: ['label', 'value', 'year', 'source'],
  faq: ['q', 'a'],
  text: [],
};
/* The field an item cannot be without — an empty one is dropped on save. */
const REQUIRED = { timeline: 'title', people: 'name', figures: 'label', faq: 'q' };

export const LIMITS = { intro: 600, body: 20000, items: 80, field: 400, longField: 3000 };
const LONG = ['text', 'a', 'note'];

const str = (v) => String(v ?? '').trim();

/** Admin input → a row to store. Returns { row, errors }. */
export function cleanSitePage(slug, b = {}) {
  const def = sitePageBySlug(slug);
  const errors = {};
  if (!def) return { row: null, errors: { slug: 'Unknown page.' } };
  const intro = str(b.intro);
  const body = String(b.body ?? '').replace(/\r\n/g, '\n').trim();
  if (intro.length > LIMITS.intro) errors.intro = `Keep the introduction under ${LIMITS.intro} characters.`;
  if (body.length > LIMITS.body) errors.body = `Keep the text under ${LIMITS.body} characters.`;

  const fields = ITEM_FIELDS[def.kind] || [];
  let items = [];
  if (fields.length) {
    items = (Array.isArray(b.items) ? b.items : [])
      .map(it => Object.fromEntries(fields.map(f => [f, str(it?.[f])])))
      .filter(it => it[REQUIRED[def.kind]]);
    if (items.length > LIMITS.items) errors.items = `Up to ${LIMITS.items} entries.`;
    for (const it of items) {
      for (const f of fields) {
        const max = LONG.includes(f) ? LIMITS.longField : LIMITS.field;
        if (it[f].length > max) errors.items = `Keep each "${f}" under ${max} characters.`;
      }
      if (it.photo_url && !/^https:\/\//i.test(it.photo_url)) errors.items = 'Photo links must start with https://';
    }
  }
  return { row: { intro, body, items, published: b.published === true }, errors };
}

/* ── Rendering helpers for the stored text ──
 * Paragraphs are separated by a blank line. A line starting "## " is a
 * heading; lines starting "- " form a bullet list. That is the whole syntax,
 * so nothing an admin types can become HTML. */
export function blocks(text) {
  const out = [];
  for (const chunk of String(text || '').replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    let para = [];
    let list = null;
    const flushP = () => { if (para.length) out.push({ type: 'p', text: para.join(' ') }); para = []; };
    const flushL = () => { if (list) out.push({ type: 'ul', items: list }); list = null; };
    for (const l of lines) {
      if (l.startsWith('## ')) { flushP(); flushL(); out.push({ type: 'h', text: l.slice(3).trim() }); }
      else if (/^[-•]\s+/.test(l)) { flushP(); (list ||= []).push(l.replace(/^[-•]\s+/, '')); }
      else { flushL(); para.push(l); }
    }
    flushP(); flushL();
  }
  return out;
}

/* ── Default texts for the four pages about this website ─────────────────── */
const CONTACT = 'Contact page (/contact)';

export const DEFAULTS = {
  help: {
    intro: 'Quick answers about membership, your account and the website. If your question is not here, write to us through the Contact page.',
    body: '',
    items: [
      { q: 'How do I become a member of TNR?', a: 'Open "Become a Member" (/membership/apply) and complete the seven short steps: membership type, personal information, education and profession, motivation, your password, the declaration, and a final review. Your application then goes to the committee for approval.' },
      { q: 'Who can join?', a: 'Under Article III of the TNR Constitution, membership is open to the youth of Roundu who support the objectives, values and principles of TNR. See "Eligibility & Guidelines" (/membership/eligibility).' },
      { q: 'How do I check whether my application has been approved?', a: 'Use "Check Application Status" (/membership/status). Once you are approved you can sign in to the Member Portal with the email and password you chose on the form.' },
      { q: 'I chose Central Executive Committee or Advisory Council on the form. Am I appointed?', a: 'No. The type you choose is a request. The committee decides the final role when it approves your application, and leadership positions are subject to eligibility review.' },
      { q: 'I forgot my password. What should I do?', a: 'On the Member Login page (/member/login) choose "Forgot password" and enter your email address. A link to set a new password will be sent to you.' },
      { q: 'How can someone confirm that I am a TNR member?', a: 'Every member has a membership card with a reference number. Anyone can check it on "Verify Membership" (/membership/verify).' },
      { q: 'How do I join an online meeting in the Virtual Hall?', a: 'Sign in and open My Meetings in the Member Portal. Meetings you are invited to appear there, and the Join button opens shortly before the start time. The host may admit people from a waiting room.' },
      { q: 'How do I apply for a scholarship or opportunity?', a: 'Open notices are listed on the Opportunities page (/opportunities). Members can see the full details and apply from the Member Portal.' },
      { q: 'Can I write an opinion piece or share a success story?', a: 'Yes. Members can submit both from the Member Portal. They are published after the committee reviews them.' },
      { q: 'How do I report a problem with the website or make a complaint?', a: 'Use Technical Support (/contact/support) for website problems, Complaints (/contact/complaints) for complaints and Feedback (/contact/feedback) for suggestions. All of them reach the TNR team.' },
    ],
  },

  privacy: {
    intro: 'This policy explains what information the TNR website collects, why it is collected, who can see it and how to contact us about it.',
    items: [],
    body: [
      '## Who we are',
      `Tehreek-e-Naujawanan Roundu (TNR) is a voluntary youth organisation serving the people of Roundu. This website (mytnr.org) and its Member Portal are run by TNR. Questions about this policy can be sent through the ${CONTACT}.`,
      '## Information you give us',
      '- Membership application: your name, gender, date of birth, mobile number, email address, where you live (country, province, city, union council and village), your photograph, education, current position and organisation, profession, the areas you would like to help with, your answers about why you want to join, how you heard about TNR, and your acceptance of the membership declaration.',
      '- Your account password, which is stored only as a one-way hash and cannot be read by anyone, including TNR administrators.',
      '- Anything you choose to submit through the Member Portal, such as opinion pieces, success stories, applications for opportunities, comments and messages sent through the Contact pages.',
      '## How we use it',
      '- To review and manage your membership, and to contact you about it.',
      '- To run TNR programmes, meetings, elections and opportunities you take part in.',
      '- To publish aggregate statistics, for example how many members live in each union council. These figures never identify an individual member.',
      '- To keep the website secure, for example by preventing automated sign-ups and abuse.',
      '## What is public',
      'Your email address, mobile number, date of birth and password are never shown on the public website.',
      '- Once you are an approved member, the public member directory shows your name, membership number, village and union council, country, education level, current position, profession and organisation, and the areas you chose to help with. Your photograph is shown only when it is set to be public.',
      '- Anyone who has your membership number can use "Verify Membership" to check that it is valid; this shows your name, membership category, village and union council, and your photograph unless it has been withheld.',
      '- Leadership profiles, published opinion pieces and success stories show the name and photograph of the person concerned.',
      '## Who can see your information',
      'Only authorised TNR administrators, each limited to the areas they are responsible for. Your information is not sold or given to advertisers. It is stored with the service providers that host this website and its database, who process it on TNR\'s behalf.',
      '## Your choices',
      'You can view and update much of your information in the Member Portal. To correct anything else, or to ask for your account to be closed, write to us through the Contact page.',
      '## Changes',
      'If this policy changes, the updated version will be published on this page.',
    ].join('\n\n'),
  },

  terms: {
    intro: 'By using the TNR website and Member Portal you agree to these terms.',
    items: [],
    body: [
      '## Using this website',
      'This website provides information about Tehreek-e-Naujawanan Roundu (TNR) and services for its members. Please use it lawfully and respectfully, and do not attempt to interfere with its operation or security.',
      '## Membership and accounts',
      '- Information you provide when applying must be correct and complete, as stated in the membership declaration.',
      '- The membership type you choose is a request; the committee decides the final role on approval.',
      '- Keep your password private. You are responsible for activity on your account.',
      '- Members agree to respect the TNR Constitution, policies, values and Code of Conduct (/about/code-of-conduct).',
      '## What you post',
      'Opinion pieces, success stories and comments are reviewed and may be edited, declined or removed if they break the Code of Conduct. You remain responsible for what you submit. Do not post anything that is false, abusive, or that you do not have the right to share.',
      '## Elections',
      'Elections held through the Election Portal follow the rules published there and the TNR Constitution.',
      '## Content and accuracy',
      'TNR works to keep information on this website accurate and up to date, but cannot guarantee it is complete at all times. Statistics are published with their source.',
      '## Changes',
      'TNR may update these terms. The current version is always the one published on this page.',
      '## Contact',
      `Questions about these terms can be sent through the ${CONTACT}.`,
    ].join('\n\n'),
  },

  accessibility: {
    intro: 'TNR wants everyone in and beyond Roundu to be able to use this website, whatever device or assistive technology they use.',
    items: [],
    body: [
      '## What we have done',
      '- Form fields have labels that screen readers announce, and errors are explained in words, not by colour alone.',
      '- The site can be used with a keyboard alone, and a "skip to content" link is provided.',
      '- Animations are reduced when your device is set to reduce motion.',
      '- Text and background colours are chosen to meet contrast guidelines.',
      '- Pages work on phones, tablets and computers, and text can be enlarged in your browser.',
      '## Known limitations',
      'Some older documents and images may not yet have text descriptions. We are working through them.',
      '## Tell us about a problem',
      'If something on this website is hard to use, please let us know through Technical Support (/contact/support). Tell us the page and what happened, and we will try to fix it.',
    ].join('\n\n'),
  },
};

/** What a page shows: the admin's published version, else the default, else nothing. */
export function effectivePage(slug, stored) {
  const def = sitePageBySlug(slug);
  if (!def) return null;
  if (stored?.published) return { ...def, ...pick(stored), source: 'admin' };
  if (DEFAULTS[slug]) return { ...def, ...DEFAULTS[slug], updated_at: null, source: 'default' };
  return { ...def, intro: '', body: '', items: [], updated_at: null, source: 'empty' };
}
const pick = (r) => ({ intro: r.intro || '', body: r.body || '', items: Array.isArray(r.items) ? r.items : [], updated_at: r.updated_at || null });
