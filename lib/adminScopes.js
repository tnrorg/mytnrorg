/* Admin permission areas.
 *
 * An admin account holds a list of SCOPES. A super admin implicitly holds all
 * of them plus the super-only tools, and that is not stored — rank is not a
 * scope, so nobody can be handed super powers by ticking a box.
 *
 * Six areas rather than one switch per tab: a permission screen with 28
 * checkboxes gets filled in by clicking "all", which is the same as having no
 * permissions at all.
 */

export const SCOPES = [
  { key: 'election',   label: 'Election Portal',  icon: '🏛️',
    hint: 'Elections, candidates, voter roll, committee, voting records, results, audit logs' },
  { key: 'membership', label: 'Membership',       icon: '🪪',
    hint: 'Applications, member records, profile requests, card & certificate templates, areas' },
  { key: 'content',    label: 'Website Content',  icon: '🖼️',
    hint: 'Hero slides, leadership, home messages, projects, schools, announcements, branding' },
  { key: 'opinions',   label: 'Opinions',         icon: '✍️',
    hint: 'Review and publish member-written articles' },
  { key: 'inbox',      label: 'Contact Inbox',    icon: '📨',
    hint: 'Messages from the contact, feedback, complaints and support forms' },
  { key: 'cec',        label: 'CEC Recruitment',  icon: '📋',
    hint: 'Committee vacancies and the applications received for them' },
  /* Its own area rather than part of Website Content.
   *
   * Applications carry an applicant's date of birth, contact details,
   * qualification and address. An admin whose job is editing hero slides has
   * no business reading that, and bundling the two would hand it to them. */
  { key: 'opportunities', label: 'Opportunities', icon: '💼',
    hint: 'Scholarships, fellowships and jobs, and the applications members send' },
  /* Its own area, for the same reason Opportunities is.
   *
   * Meetings carry attendance records and the minutes of the Advisory Council
   * and the CEC — who turned up, who did not, and what was decided. That is
   * not something to hand to an admin because they also edit hero slides. */
  { key: 'meetings', label: 'TNR Meetings', icon: '🎥',
    hint: 'Schedule meetings, invite members, attendance, minutes, recordings' },
  /* Its own area, and a narrow one.
   *
   * This screen answers "how active is each member" for all 293 of them by
   * name. That is a judgement about people, it is the kind of thing that gets
   * quoted in an election, and it should be reachable by the office bearers
   * who need it rather than by everyone who happens to hold an admin login. */
  { key: 'analytics', label: 'Progress Analytics', icon: '📈',
    hint: 'Member and leadership participation, attendance over the year, activity log' },
  /* Official documents issued in TNR's name — endorsement and membership
   * verification letters. Its own area because a letter is a recommendation
   * signed by the President: drafting one reads member records and puts
   * words in TNR's mouth. Approval needs more than this area — the approver
   * must also be a configured signatory (Documents → Endorsement Letters). */
  { key: 'documents', label: 'Official Documents', icon: '📜',
    hint: 'Endorsement and membership verification letters, and the TNR Files library' },
];

export const SCOPE_KEYS = SCOPES.map(s => s.key);
export const ALL_SCOPES = [...SCOPE_KEYS];

/** Drop anything that is not a real scope. Used on every write. */
export function cleanScopes(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map(s => String(s || '').trim()).filter(s => SCOPE_KEYS.includes(s)))];
}

export const scopeLabel = (k) => SCOPES.find(s => s.key === k)?.label || k;

/* ── Route → scope map ────────────────────────────────────────────────────
 *
 * Keyed by the FIRST path segment after /api/admin/. Values:
 *
 *   ANY    — any signed-in admin (own account, or a shared lookup)
 *   SUPER  — super admin only
 *   [...]  — holder of at least one of these scopes
 *
 * Every segment that exists must appear here. An unmapped segment is DENIED,
 * not allowed: a new route added later fails loudly and visibly in testing,
 * whereas failing open would hand every admin a permission nobody granted and
 * make no noise about it.
 */
export const ANY = 'ANY';
export const SUPER = 'SUPER';

export const ROUTE_SCOPES = {
  // Pre-auth or own-account. Never scoped.
  login: ANY,
  me: ANY,
  '2fa': ANY,
  // Returns only the sections the caller may see — the route filters itself.
  dashboard: ANY,
  /* Changing YOUR OWN password. Any signed-in admin, deliberately — the whole
   * point is that securing your own account does not require asking someone
   * with more permissions than you. The route verifies the current password
   * and only ever touches the caller's own row. */
  password: ANY,

  // Super admin only. These routes already call requireSuperAdmin; naming them
  // here as well means a route that ever gets downgraded to requireAdmin by
  // mistake is still refused.
  admins: SUPER,
  visitors: SUPER,
  'voter-data': SUPER,
  'committee-vote': SUPER,
  /* The whole database as a file. Super admin only, and deliberately not an
   * area that can be ticked for someone: whoever holds this holds every
   * member's record at once. */
  backup: SUPER,

  // ── Election Portal ──
  elections: ['election'],
  candidates: ['election'],
  members: ['election'],          // the VOTER roll, not membership records
  committee: ['election'],
  reminders: ['election'],
  records: ['election'],
  results: ['election'],
  logs: ['election'],
  lock: ['election'],
  positions: ['election'],
  settings: ['election'],         // election settings, read by ElectionsTab

  // ── Membership ──
  membership: ['membership'],
  areas: ['membership'],
  'card-settings': ['membership'],
  'certificate-settings': ['membership'],
  /* Possible-duplicate registrations awaiting a human verdict.
   *
   * `membership` and nothing wider. A flag names two people and asserts they
   * may be the same person, which is the most damaging claim in this database
   * to get wrong — so it is visible only to the office bearers who already see
   * full membership records and who are the ones who can actually resolve it
   * by picking up the phone. It is deliberately NOT under `content` or
   * `analytics`, where a far larger group of admins would inherit it. */
  duplicates: ['membership'],
  /* University Ambassador assignments, university/campus mapping, ambassador
   * requests and the ambassador activity log. `membership` because every
   * action here decides which members an ambassador can see — the same people
   * who already see full member records are the ones who may grant that. */
  'university-ambassadors': ['membership'],

  // ── Website content ──
  hero: ['content'],
  leadership: ['content'],
  messages: ['content'],
  announcements: ['content'],       // one-line ticker notices
  news: ['content'],                // full News & Announcements articles
  branding: ['content'],
  projects: ['content'],
  'project-settings': ['content'],
  institutions: ['content'],
  'email-test': ['content'],      // the test-send button on the Branding tab
  /* Member achievements awaiting approval for the public site. Under `content`
   * for the same reason News and Opinions are: the decision being made is
   * "should this go on the website", which is the website team's call. The
   * queue shows the author's name, membership number and Union Council — the
   * things that will be on the public card — and nothing more private. */
  'success-stories': ['content'],
  /* Initiatives pages (Education, Youth, Welfare, Health, Women, Projects):
   * the page text and the activities shown on them. Website content. */
  initiatives: ['content'],
  /* Site pages: History, Previous Leadership, Literacy/Health/Tourism
   * statistics, Help & FAQs, Privacy, Terms, Accessibility. Website content. */
  'site-pages': ['content'],
  /* The six figures under the home-page hero: live or entered by hand.
   * Website content. */
  'home-stats': ['content'],
  /* Volunteer roles and the members who applied for them. Membership area:
   * the list shows applicants' names and contact details. */
  volunteer: ['membership'],
  /* UC Management: coordinator appointments, villages and Village Focal
   * Persons, UC tasks, issues and reports. Membership area — it shows
   * members by council and village. Deciding a VFP appointment additionally
   * requires a Super Admin (checked in the vfp route). */
  'uc-office': ['membership'],
  /* Population statistics datasets (Roundu GIS Atlas and later revisions).
   * `content`, like Projects statistics: the decision is what figures appear
   * on the public statistics pages. No personal data is involved. Publishing
   * additionally needs a second admin (see the [id] route). */
  population: ['content'],
  /* Endorsement letters: drafts, review, issuance, templates, signatories,
   * audit, files. One segment for the module; super-admin-only actions
   * (templates, signatories, revocation) are checked inside the routes, and
   * approval additionally requires being the letter's linked signatory. */
  endorsements: ['documents'],
  /* TNR Files — the organisation's private file library (any file type).
   * Same area as the letters: both are TNR's official documents. Permanent
   * deletion is super-admin only, checked in the route. */
  files: ['documents'],

  // ── Single-area modules ──
  opinions: ['opinions'],
  /* Comment reports and moderation for the feed. Open to either area; the
     route then checks each comment against its own area — opinion comments
     need Opinions, comments on news, stories and opportunities need Website
     Content. */
  engagement: ['opinions', 'content'],
  contact: ['inbox'],
  cec: ['cec'],
  opportunities: ['opportunities'],

  /* ── UC Coordinator recruitment ──
   *
   * Under `membership`, NOT a new area of its own, and not under `cec`.
   *
   * Not `cec`, because that area is the Central Executive Committee's own
   * recruitment — a different body, reviewed by different people.
   *
   * Not a new scope, because a new scope is held by nobody until somebody
   * grants it, and a screen that is invisible on the day it ships reads as a
   * feature that was never built. The deciding question is whether this
   * discloses anything new, and it does not: an application carries a member's
   * name, membership number, Union Council, addresses, contact details,
   * education and profession — every one of which the Membership area already
   * shows for all 293 members. So no privilege boundary is crossed by putting
   * it here, and the office bearers who run membership are the ones who run
   * this process anyway. */
  'uc-coordinator': ['membership'],

  // ── TNR Meetings ──
  // One segment covers the whole module: /api/admin/meetings and everything
  // nested under it (participants, audience, attendance, minutes, documents).
  meetings: ['meetings'],

  // ── Progress Analytics ──
  // Contribution records, the manual activity log, and the year export.
  analytics: ['analytics'],
  // Aggregated search terms and result categories. No per-person data exists.
  'search-analytics': ['analytics'],

  // Union councils are a shared lookup: the candidate forms read them and the
  // Areas screen maintains them, so either area is enough.
  unions: ['election', 'membership'],
  // Generic image upload, reached from the certificate and content editors.
  'upload-signature': ['membership', 'content'],
};

/**
 * The requirement for a request path.
 * @returns {'ANY'|'SUPER'|string[]|null} null when the path is not an admin
 *          API route or is unmapped (unmapped ⇒ caller must deny).
 */
export function requirementFor(pathname = '') {
  const m = String(pathname).match(/\/api\/admin\/([^/?#]+)/);
  if (!m) return null;
  const seg = decodeURIComponent(m[1]);
  return Object.prototype.hasOwnProperty.call(ROUTE_SCOPES, seg) ? ROUTE_SCOPES[seg] : null;
}

/** Does this admin token satisfy a requirement? */
export function satisfies(admin, requirement) {
  if (!admin) return false;
  const isSuper = admin.role === 'super_admin' || admin.role === 'superadmin';
  if (isSuper) return true;                 // super admins hold everything
  if (requirement === SUPER) return false;
  if (requirement === ANY) return true;
  if (!Array.isArray(requirement)) return false;
  const held = Array.isArray(admin.scopes) ? admin.scopes : [];
  return requirement.some(s => held.includes(s));
}
