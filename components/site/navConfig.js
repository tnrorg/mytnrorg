// ── TNR site navigation ────────────────────────────────────────────────────
// Structure follows the 10-item information architecture: Home, About TNR,
// Leadership, Initiatives, Membership, Members, Opportunities, Media,
// Election Portal, Contact.
//
// IMPORTANT: an audit found 73 of the previous 94 nav links pointed at pages
// that do not exist. Every entry is now either a real route or explicitly
// marked `soon`, which the header renders as a non-clickable "Soon" chip.
// That keeps the full roadmap visible without sending anyone to a 404.
// When a page is built, delete its `soon: true` and the link goes live.
//
// Election Portal points at the LIVE existing system — nothing here touches
// election data, APIs or logic.

const soon = (label, href) => ({ label, href, soon: true });
const live = (label, href) => ({ label, href });

/* ── `short`: the label the desktop capsule bar uses ──────────────────────────
 *
 * The header is a single floating pill, so every top-level label competes for
 * one fixed width. Measured on the live site at a 1440px viewport, the eleven
 * full labels need 1355px of bar — more than the 1400px container has left
 * after the logo and the sign-in buttons, which is why items were being
 * squeezed before this change.
 *
 * So the capsule renders `short` where one is given and `label` otherwise.
 * `label` is still the real name of the section and is what the mobile drawer,
 * the footer and every other consumer show — nothing about the information
 * architecture is shortened, only the pixels in the bar. */

export const NAV = [
  { label: 'Home', href: '/' },

  { label: 'About TNR', short: 'About', href: '/about', items: [
    live('About Us', '/about'),
    live('Vision & Mission', '/about/vision-mission'),
    live('Constitution', '/about/constitution'),
    live('Governance Structure', '/about/governance'),
    live('Code of Conduct', '/about/code-of-conduct'),
    live('History of TNR', '/about/history'),
  ]},

  { label: 'Leadership', href: '/about/executive-committee', items: [
    live('Central Executive Committee', '/about/executive-committee'),
    live('Advisory Council', '/about/advisory-council'),
    live('Union Council Members', '/about/uc-members'),
    live('Country Ambassadors', '/about/country-ambassadors'),
    live('University Ambassadors', '/about/university-ambassadors'),
    live('Apply for an Executive Position', '/cec/apply'),
    live('Office Bearers', '/about/office-bearers'),
    live('Election Commission', '/about/election-committee'),
    live('Previous Leadership', '/about/previous-leadership'),
    live("President's Message", '/about/presidents-message'),
  ]},

  /* Every initiative page is built (app/initiatives). Text and activities
     are written in Admin → Website Content → Initiatives. */
  { label: 'Initiatives', href: '/initiatives', items: [
    live('Education & Scholarships', '/initiatives/education'),
    live('Youth Development', '/initiatives/youth'),
    live('Community Welfare', '/initiatives/welfare'),
    live('Health Awareness', '/initiatives/health'),
    live('Women Empowerment', '/initiatives/women'),
    live('Projects & Impact', '/initiatives/projects'),
  ]},

  { label: 'Membership', href: '/membership', items: [
    live('Membership Overview', '/membership'),
    live('Become a Member', '/membership/apply'),
    live('Check Application Status', '/membership/status'),
    live('Verify Membership', '/membership/verify'),
    live('Members Analytics', '/members'),
    live('Member Login', '/member/login'),
    live('Eligibility & Guidelines', '/membership/eligibility'),
    live('Volunteer With TNR', '/volunteer'),
  ]},

  /* Points at the PUBLIC board, not the member portal.
   *
   * This menu previously sent every visitor to /member/opportunities, which
   * demands a login — so an unregistered visitor following "Opportunities"
   * from the main navigation hit a sign-in wall instead of the thing being
   * advertised. The public board promotes; the portal holds the detail. */
  { label: 'Opportunities', href: '/opportunities', items: [
    live('All Opportunities', '/opportunities'),
    live('Scholarships', '/opportunities?category=Scholarship'),
    live('Fellowships', '/opportunities?category=Fellowship'),
    live('Jobs & Internships', '/opportunities?category=Job'),
    live('Training & Mentorship', '/opportunities?category=Training'),
    live('Member Portal', '/member/opportunities'),
  ]},

  /* TNR Virtual Hall — the online meeting hall.
   *
   * The top-level link goes to the PUBLIC page, which describes the facility.
   * It does not and must not list meetings: a visitor should not be able to
   * learn that the Advisory Council sits on Friday, who was invited, or what
   * is on the agenda. Members reach their own invitations through the portal
   * link below, where the server checks who they are.
   *
   * Same lesson as Opportunities above — the main navigation points at
   * something a visitor can actually read, not at a sign-in wall. */
  { label: 'TNR Virtual Hall', short: 'Virtual Hall', href: '/virtual-hall', items: [
    live('About the Virtual Hall', '/virtual-hall'),
    live('My Meetings (Member Portal)', '/member/meetings'),
    live('Member Login', '/member/login'),
  ]},

  // Membership figures are computed from records. Literacy, Health and Tourism
  // are district-level facts member data cannot answer: an admin publishes
  // them, with their source, in Admin → Site Pages, and until then each page
  // says it is being prepared. Interactive Reports links every dashboard.
  { label: 'Roundu Statistics', short: 'Statistics', href: '/statistics', items: [
    live('TNR Membership in Numbers', '/statistics'),
    live('Education Statistics', '/statistics/education'),
    live('Employment Statistics', '/statistics/employment'),
    live('Projects Statistics', '/statistics/projects'),
    live('Population', '/statistics/population'),
    live('Literacy Rate', '/statistics/literacy'),
    live('Health Statistics', '/statistics/health'),
    live('Tourism Statistics', '/statistics/tourism'),
    live('Interactive Reports', '/statistics/reports'),
  ]},

  /* Media carries no `soon` entries: every item below is a page that exists.
   *
   * Press Releases, Photo Gallery, Video Gallery, Publications & Downloads and
   * Upcoming Events used to sit here as roadmap placeholders. They were
   * removed rather than promoted to live links, because none of those pages
   * has been built — /media/press, /media/photos, /media/videos,
   * /media/downloads and /events all 404, and Events exists only inside the
   * member portal behind a login.
   *
   * A visitor who clicks a menu item and lands on "page not found" concludes
   * the site is broken. A menu that simply does not offer the item tells them
   * nothing is wrong. When one of those pages is built, add it back with
   * live() — the labels and intended paths are named above so nothing about
   * the plan is lost. */
  { label: 'Media', items: [
    /* First in the group. It is the most human thing on the site — real
     * members, with their photographs, saying what they achieved — and it is
     * the page most likely to make a visitor want to join. */
    live('TNR Success Stories', '/media/success-stories'),
    // Member-written pieces, published after committee review.
    live('Opinions', '/media/opinions'),
    live('News & Announcements', '/media/news'),
  ]},

  { label: 'Election Portal', short: 'Election', href: '/election-portal', highlight: true, items: [
    live('Current Election', '/election-portal'),
    live('Voter Verification', '/vote'),
    live('Election Results', '/results'),
    live('Live Dashboard', '/dashboard'),
    live('Election Guidelines', '/election-portal#process'),
  ]},

  { label: 'Contact', items: [
    // All four forms reach the same inbox. Help Centre & FAQs is a Site Page
    // (Admin → Site Pages) with a built-in default.
    live('Contact Us', '/contact'),
    live('Feedback', '/contact/feedback'),
    live('Complaints', '/contact/complaints'),
    live('Technical Support', '/contact/support'),
    live('Help Centre & FAQs', '/help'),
  ]},
];

// Footer legal / policy links. Privacy, Terms and Accessibility are Site Pages
// (Admin → Site Pages) with built-in defaults; Site Map is generated from NAV.
export const FOOTER_LINKS = [
  live('Constitution', '/about/constitution'),
  live('Code of Conduct', '/about/code-of-conduct'),
  live('Governance', '/about/governance'),
  live('Privacy Policy', '/legal/privacy'),
  live('Terms & Conditions', '/legal/terms'),
  live('Accessibility', '/legal/accessibility'),
  live('Site Map', '/site-map'),
];

/** Flattened list of routes still to be built — handy for a roadmap page. */
export const PLANNED_ROUTES = NAV
  .flatMap(n => n.items || [])
  .concat(FOOTER_LINKS)
  .filter(i => i.soon)
  .map(i => i.href);

/* ── Mobile bottom navigation ────────────────────────────────────────────────
 *
 * Exactly four, in this order: Home, Feed, Notifications, Account.
 * Everything else on the site is reached from the hamburger menu, which keeps
 * the full NAV above.
 *
 * `match` decides which tab is lit for the page being viewed. Feed owns the
 * feed itself and every article it links into, so reading a news story or an
 * opinion still shows the reader where they are. Account is not a page: it
 * lights while its sheet is open, and on the pages a visitor reaches from it.
 */
export const MOBILE_TABS = [
  { key: 'home', label: 'Home', href: '/', match: (p) => p === '/' },
  { key: 'feed', label: 'Feed', href: '/feed',
    match: (p) => p === '/feed' || p.startsWith('/feed/') || p.startsWith('/media/') },
  /* Not a page either: opens the notifications panel. Directly after Feed. */
  { key: 'notifications', label: 'Notifications',
    match: (p) => p === '/member/notifications' },
  { key: 'account', label: 'Account',
    match: (p) => ['/member/login', '/member/set-password', '/membership/apply', '/membership/status']
      .some(r => p === r || p.startsWith(r + '/')) },
];

/* Where the Account sheet sends people. Existing routes only. */
export const ACCOUNT_ROUTES = {
  login: '/member/login',
  register: '/membership/apply',
  portal: '/member/dashboard',
  profile: '/member/profile',
  notifications: '/member/notifications',
  admin: '/admin',
};
