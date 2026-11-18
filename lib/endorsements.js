/* Official endorsement letters — shared vocabulary and the letter text.
 *
 * Client-safe (no database). The admin editor, the server issuance pipeline
 * and the tests all build a letter through the same functions here, so the
 * preview an administrator approves is the document that is issued.
 *
 * WHAT A LETTER MAY CLAIM
 * An endorsement is a recommendation in TNR's name, so it says only what TNR
 * has checked:
 *   • membership facts come from the member record;
 *   • the father's name appears only when an administrator records it AND
 *     says how it was verified (it is not on the member record);
 *   • the contribution paragraph appears only when a contribution is written
 *     AND the evidence it was checked against is recorded;
 *   • "issued upon the member's request" appears only when a request was
 *     actually received and its details are recorded; otherwise the letter
 *     says it is issued on TNR's own recommendation;
 *   • no template guarantees character, academic performance or suitability.
 * A member who only needs proof of membership gets a Membership Verification
 * Letter, which recommends nothing.
 */

export const ORG = {
  name: 'Tehreek-e-Nojawanan Roundu',
  short: 'TNR',
  full: 'Tehreek-e-Nojawanan Roundu (TNR)',
  line1: 'TEHREEK-E-NOJAWANAN ROUNDU',
  line2: 'ROUNDU · GILGIT-BALTISTAN',
  site: 'https://www.mytnr.org',
};

/* Purposes. `series` is the reference series: endorsements share END, the
   verification letter has its own so it is never mistaken for an endorsement. */
export const PURPOSES = {
  general:                 { label: 'General Endorsement',               series: 'END', opportunityHint: 'academic, professional and community opportunities', opportunityRequired: false },
  employment:              { label: 'Employment / Job Application',      series: 'END', opportunityHint: 'the position of Assistant Engineer at …', opportunityRequired: true },
  scholarship:             { label: 'Scholarship Application',           series: 'END', opportunityHint: 'the … Scholarship 2027', opportunityRequired: true },
  admission:               { label: 'University Admission',              series: 'END', opportunityHint: 'admission to the MS Data Science programme at …', opportunityRequired: true },
  fellowship:              { label: 'Fellowship / Internship',           series: 'END', opportunityHint: 'the … Fellowship / internship at …', opportunityRequired: true },
  professional:            { label: 'Professional Development Program',  series: 'END', opportunityHint: 'the … professional development programme', opportunityRequired: true },
  leadership:              { label: 'Leadership / Volunteer Program',    series: 'END', opportunityHint: 'the … leadership / volunteer programme', opportunityRequired: true },
  custom:                  { label: 'Custom Endorsement',                series: 'END', opportunityHint: 'what TNR is recommending the member for', opportunityRequired: true },
  membership_verification: { label: 'Membership Verification Letter',    series: 'VER', opportunityHint: '', opportunityRequired: false },
};
export const PURPOSE_KEYS = Object.keys(PURPOSES);
export const isEndorsement = (p) => PURPOSES[p]?.series === 'END';

export const STATUSES = {
  draft:            { label: 'Draft',            tone: 'gray' },
  pending_approval: { label: 'Pending Approval', tone: 'amber' },
  approved:         { label: 'Approved',         tone: 'blue' },   // signed off; files being produced
  issued:           { label: 'Issued',           tone: 'green' },
  rejected:         { label: 'Rejected',         tone: 'red' },
  revoked:          { label: 'Revoked',          tone: 'red' },
};
export const EDITABLE = ['draft', 'rejected'];
export const ELIGIBLE_MEMBER_STATUSES = ['approved', 'active'];

export const BASIS = {
  member_request: 'upon the member’s request',
  organizational: 'upon the recommendation of TNR',
};

/* ── Default templates (version 1) ──────────────────────────────────────────
   Tokens are filled by composeLetter(). Markup: **bold**, ==name in green==.
   A paragraph that ends up empty (an omitted clause) is dropped. */
const ENDORSE_INTRO =
  'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of ' +
  '**Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**, and is currently in good standing.';
const ENDORSE_CONTRIB = '{{contribution_paragraph}}';
const ENDORSE_CLOSE =
  'This letter is issued {{basis}} for the stated purpose. For verification, please refer to the unique ' +
  'document reference number and QR code.';

const endorseBody = (recommend) => [ENDORSE_INTRO, ENDORSE_CONTRIB, recommend, ENDORSE_CLOSE].join('\n\n');
const RECOMMEND =
  'Based on the member’s verified association with TNR{{contribution_basis}}, TNR is pleased to endorse and ' +
  'recommend =={{name}}== for **{{opportunity}}**{{recipient_clause}}.';

export const DEFAULT_TEMPLATES = {
  general:      { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  employment:   { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement for Employment – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  scholarship:  { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement for Scholarship – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  admission:    { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement for University Admission – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  fellowship:   { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement for Fellowship / Internship – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  professional: { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement for Professional Development – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  leadership:   { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement for Leadership / Volunteer Programme – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  custom:       { title: 'Official Letter of Endorsement', subject: 'Letter of Endorsement – {{name}} (Membership ID: {{membership_id}})', body: endorseBody(RECOMMEND) },
  membership_verification: {
    title: 'Membership Verification Letter',
    subject: 'Membership Verification – {{name}} (Membership ID: {{membership_id}})',
    body: [
      'This is to certify that =={{name}}=={{father_clause}}{{residence_clause}}, is a registered member of ' +
      '**Tehreek-e-Nojawanan Roundu (TNR)**, bearing Membership ID **{{membership_id}}**{{member_since_clause}}, and is currently in good standing.',
      'This letter confirms membership only. It is not an endorsement or recommendation by TNR for any purpose.',
      'This letter is issued {{basis}}. For verification, please refer to the unique document reference number and QR code.',
    ].join('\n\n'),
  },
};

export const TOKENS = [
  ['{{name}}', 'Member’s full name'],
  ['{{membership_id}}', 'TNR Membership ID'],
  ['{{father_clause}}', '“, son of …” — only when verified'],
  ['{{residence_clause}}', '“, resident of (village), Union Council (name), Roundu”'],
  ['{{member_since_clause}}', '“ since <month year>” — membership date'],
  ['{{contribution_paragraph}}', 'Verified contribution paragraph, or nothing'],
  ['{{contribution_basis}}', '“, contributions, and relevant experience” when verified'],
  ['{{opportunity}}', 'What TNR recommends the member for'],
  ['{{recipient_clause}}', '“ at <recipient organisation>” when given'],
  ['{{basis}}', 'upon the member’s request / upon the recommendation of TNR'],
];

/* ── Composition ────────────────────────────────────────────────────────── */

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const ucName = (uc) => clean(uc).replace(/^UC\s+/i, '').replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase());
const monthYear = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

/** The relation word for the father clause, from the member's recorded gender. */
export function relationFor(gender, override) {
  if (override === 'son' || override === 'daughter') return override;
  const g = String(gender || '').toLowerCase();
  if (g === 'male' || g === 'm') return 'son';
  if (g === 'female' || g === 'f') return 'daughter';
  return null;
}

/** Values for every token, from the member record and the letter's verified fields. */
export function tokenValues(member = {}, letter = {}) {
  const name = clean(member.full_name);
  const village = clean(member.village);
  const uc = ucName(member.union_council);
  const relation = relationFor(member.gender, letter.father_relation);
  const father = clean(letter.father_name);
  const contribution = clean(letter.contribution_details);
  const contributionOk = !!contribution && !!clean(letter.contribution_evidence);
  const recipient = clean(letter.recipient_org);

  let residence = '';
  if (village && uc) residence = `, resident of **${village}**, Union Council **${uc}**, Roundu`;
  else if (village) residence = `, resident of **${village}**, Roundu`;
  else if (uc) residence = `, of Union Council **${uc}**, Roundu`;

  return {
    name,
    membership_id: clean(member.membership_id),
    father_clause: father && relation && clean(letter.father_verification) ? `, ${relation} of **${father}**` : '',
    residence_clause: residence,
    member_since_clause: member.member_since ? ` since **${monthYear(member.member_since)}**` : '',
    contribution_paragraph: contributionOk
      ? `The member has demonstrated commitment to TNR’s educational, community development and welfare initiatives through **${contribution}**. Their participation reflects responsibility, dedication and a willingness to contribute toward community development.`
      : '',
    contribution_basis: contributionOk ? ', contributions and relevant experience' : '',
    opportunity: clean(letter.opportunity) || (PURPOSES[letter.purpose]?.opportunityRequired ? '' : 'academic, professional and community opportunities'),
    recipient_clause: recipient ? ` at **${recipient}**` : '',
    basis: BASIS[letter.request_basis] || BASIS.organizational,
  };
}

export function fill(text, values) {
  return String(text || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (all, k) => (k in values ? values[k] : all));
}

/** Template + member + verified fields → { subject, body } (markup kept). */
export function composeLetter(template, member, letter) {
  const v = tokenValues(member, letter);
  const subject = fill(template.subject, v).replace(/\s+/g, ' ').trim();
  const body = fill(template.body, v)
    .split(/\n\s*\n/).map(p => p.replace(/[ \t]+/g, ' ').trim()).filter(Boolean)
    .join('\n\n');
  return { subject, body };
}

export const paragraphsOf = (body) => String(body || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
export const plain = (s) => String(s || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/==([^=]+)==/g, '$1');

/* ── Checks before submission / approval / issue ─────────────────────────── */
export function validateLetter(letter = {}, member = null) {
  const errors = [];
  if (!member) errors.push('Choose a member.');
  else if (!ELIGIBLE_MEMBER_STATUSES.includes(member.status) || member.deleted_at) {
    errors.push(`This member is ${member.deleted_at ? 'removed' : member.status}. Only members in good standing (approved or active) can receive a letter.`);
  }
  if (!PURPOSES[letter.purpose]) errors.push('Choose the purpose of the letter.');
  const p = PURPOSES[letter.purpose];
  if (p?.opportunityRequired && !clean(letter.opportunity)) errors.push('Say what TNR is recommending the member for.');
  if (!clean(letter.subject)) errors.push('The subject is empty.');
  if (!clean(letter.body)) errors.push('The letter text is empty.');
  const all = `${letter.subject || ''}\n${letter.body || ''}`;
  if (/\{\{[^}]*\}\}/.test(all)) errors.push('The letter still contains template tokens like {{…}}. Fill or remove them.');
  if (/\[[^\]\n]{2,}\]/.test(all)) errors.push('The letter still contains bracketed placeholders like [ … ]. Replace them with verified information.');
  if (clean(letter.father_name) && !clean(letter.father_verification)) errors.push('Record how the father’s name was verified, or remove it.');
  if (clean(letter.contribution_details) && !clean(letter.contribution_evidence)) errors.push('Record the evidence the contribution was checked against, or remove the contribution.');
  if (letter.request_basis === 'member_request' && !clean(letter.request_note)) errors.push('Record when and how the member requested this letter.');
  if (!letter.signatory_id) errors.push('Choose the authorised signatory.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(letter.issue_date || ''))) errors.push('Set the issue date.');
  if (String(letter.body || '').length > 6000) errors.push('The letter text is too long (6,000 characters at most).');
  return { ok: errors.length === 0, errors };
}

/* ── Presentation helpers ───────────────────────────────────────────────── */
export const fmtDate = (d) => (d ? new Date(String(d).length === 10 ? `${d}T00:00:00Z` : d)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—');

/** "TNR-Endorsement-TNR-MN-0001-TNR-CEC-END-2026-0001.pdf" — safe for any filesystem. */
export function fileName(letter, member, format) {
  const safe = (s) => String(s || '').replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const kind = letter?.purpose === 'membership_verification' ? 'Membership-Verification' : 'Endorsement';
  return `TNR-${kind}-${safe(member?.membership_id) || 'member'}-${safe(letter?.reference_no) || 'draft'}.${format === 'jpg' ? 'jpg' : 'pdf'}`;
}

/** Verification URL encoded in the QR code. */
export const verifyUrl = (token, origin = ORG.site) => `${origin.replace(/\/$/, '')}/verify/document/${token}`;

/**
 * The model the canonical layout draws (lib/documents/letterLayout.js).
 * `issued` controls everything that must not appear before approval: the
 * reference, the QR code and the signature.
 */
export function letterModel({ letter, member, signatory, issued = false, qr = null, qrSample = null, title, contact = null }) {
  const subject = letter.subject || '';
  const paragraphs = paragraphsOf(letter.body);
  const recipient = clean(letter.recipient_org);
  return {
    org1: ORG.line1,
    org2: ORG.line2,
    title: title || DEFAULT_TEMPLATES[letter.purpose]?.title || 'Official Letter of Endorsement',
    reference: issued && letter.reference_no ? letter.reference_no : 'Assigned on issue',
    date: fmtDate(letter.issue_date),
    // The page heading. The subject line already says "Letter of Endorsement",
    // so the heading does not repeat it.
    heading: 'TO WHOM IT MAY CONCERN',
    salutation: recipient ? [`To: ${recipient}`] : [],
    subject: `Subject: ${subject}`,
    paragraphs,
    closing: 'Yours faithfully,',
    qr: issued ? qr : null,
    qrSample: issued ? null : qrSample,
    scanLabel: 'SCAN TO VERIFY',
    refCaption: issued && letter.reference_no ? letter.reference_no : 'Real QR + reference on approval',
    issuedLabel: 'Issued on',
    issuedDate: fmtDate(letter.issue_date),
    signature: {
      has: issued && !!signatory?.signature,
      name: signatory?.display_name || 'Authorised signatory',
      title: signatory?.title || '',
      org: signatory?.org_line || ORG.full,
    },
    draft: !issued,
    // Red website · email line along the bottom of every page (null = none).
    contact: contact && (contact.website || contact.email) ? { website: contact.website || '', email: contact.email || '' } : null,
  };
}
