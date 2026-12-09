// ─────────────────────────────────────────────────────────────────────────────
// Source: TNR Governance Handbook, Version 2.1 — approved 10 October 2026 by
// the Advisory Council and Central Executive Committee. Text below is copied
// VERBATIM from that document. Do not paraphrase or "improve" this wording: it
// is the approved governance text of the organisation. Any change must come
// from an approved amendment.
//
// CONSTITUTION, CODE_OF_CONDUCT and ELECTORAL_PROCEDURES were extracted from
// the PDF by script, clause by clause, not retyped. Sub-clauses a), b), c) are
// run into the clause as (a), (b), (c).
//
// The Handbook prints "ARTICLE XIII" on two consecutive articles of the
// Constitution (2.13 Finance and Records, 2.14 Governing Documents), so the
// articles after them are numbered one lower than their position. That is how
// the approved document reads and it is reproduced here unchanged. `section`
// (2.13, 2.14 …) is unique and is what pages use for keys and anchors.
//
// The Urdu core values are typed here in correct script order; the PDF's text
// layer stores them with direction marks, which is an extraction artefact.
// ─────────────────────────────────────────────────────────────────────────────

export const HANDBOOK = {
  title: 'TNR Governance Handbook',
  version: 'Version 2.1',
  approvedBy: 'Advisory Council and Central Executive Committee',
  approved: '10 October 2026',
  status: 'Official Governance Document',
  pdf: '/TNR-Governance-Handbook.pdf',
};

// ── ABOUT TNR (Handbook, page iv) ──
export const WHO_WE_ARE =
  'Tehreek-e-Nojawanan Roundu (TNR) is a voluntary youth organisation established to serve the people of Roundu through youth engagement, leadership development, volunteerism, community participation, and constructive civic engagement.';

export const WHAT_WE_DO = [
  'Promote education and skills development',
  'Encourage leadership and civic responsibility',
  'Support community welfare initiatives',
  'Foster volunteerism',
  'Promote environmental responsibility',
  'Strengthen unity and social cohesion',
];

export const GUIDING_PRINCIPLES = [
  'Integrity', 'Accountability', 'Transparency', 'Service',
  'Unity', 'Diversity', 'Respect', 'Inclusion',
];

// ── EMBLEM, MOTTO & SYMBOLISM (Handbook, page v) ──
export const MOTTO = 'Transforming Youth Potential into Progress for Roundu';

export const CORE_VALUES = [
  ['تعلیم', 'Education'],
  ['صحت', 'Health'],
  ['سیاحت', 'Tourism'],
  ['سیاست', 'Politics'],
  ['ثقافت', 'Culture'],
];

export const COLOURS = [
  ['Green', '#0B6B4F', 'Growth, hope, development, sustainability, and service.'],
  ['White', '#FFFFFF', 'Integrity, transparency, peace, and accountability.'],
  ['Gold', '#D4A72C', 'Excellence, aspiration, knowledge, and leadership.'],
];

// ── FOREWORD (Handbook, page iii) ──
export const FOREWORD = [
  'The youth of Roundu represent one of the region’s greatest strengths and most valuable resources. Their energy, talent, creativity, and commitment have the potential to contribute significantly to the social, educational, cultural, and developmental progress of our community.',
  'Tehreek-e-Nojawanan Roundu (TNR) was established to provide a constructive, inclusive, and non-partisan platform through which young people can learn, serve, lead, and contribute positively to society.',
  'This Governance Handbook brings together the foundational documents that guide the organisation, including its Constitution, Vision, Mission, Manifesto, Leadership Framework, and Code of Conduct.',
  'The purpose of this handbook is not merely to regulate organisational affairs but to cultivate a culture of responsible leadership, ethical conduct, community service, and institutional continuity.',
  'We encourage all members, volunteers, office-bearers, and advisors to uphold these principles and contribute towards building a stronger, more informed, and more united Roundu.',
];

// ── VISION, MISSION & MANIFESTO (Handbook, Chapter 1) ──
export const VISION = 'To Transform Youth Potential into Progress for Roundu';

export const MISSION =
  'To empower the youth of Roundu through learning, leadership, and service to drive sustainable and inclusive community progress.';

export const STRATEGIC_PRIORITIES = [
  ['Quality Education', 'SDG 4'],
  ['Good Health and Well-Being', 'SDG 3'],
  ['Gender Equality', 'SDG 5'],
  ['Decent Work and Economic Growth', 'SDG 8'],
  ['Climate Action', 'SDG 13'],
  ['Peace, Justice and Strong Institutions', 'SDG 16'],
];

export const MANIFESTO = [
  ['Education, Skills and Career Development',
   'We will support the educational and professional growth of young people through mentorship to equip the youth of Roundu with the skills and confidence needed to succeed in higher education, employment, and entrepreneurship.'],
  ['Civic Awareness and Community Leadership',
   'We will promote informed citizenship, critical thinking, and responsible leadership. Through constructive dialogue, public awareness activities, and community engagement, we will encourage young people to actively participate in addressing local challenges and contributing to the collective well-being of Roundu.'],
  ['Volunteerism and Community Well-being',
   'We will foster a culture of service by mobilising volunteers for community initiatives, health awareness campaigns, blood donation drives, emergency response efforts, and other activities that address local needs and strengthen social responsibility.'],
  ['Mountain Heritage and Environmental Responsibility',
   'We will support initiatives related to cleanliness, waste reduction, water conservation, tree plantation, environmental awareness, and the protection of the region’s fragile mountain ecosystems.'],
];

// ── GOVERNANCE STRUCTURE (Handbook, Chapter 3) ──
export const GOVERNANCE_INTRO =
  'The governance structure of Tehreek-e-Nojawanan Roundu (TNR) is designed to ensure effective leadership, accountability, representation and community participation at all organisational levels.';

/* Section 3.1 lists the EGC and the EC together as "independent bodies
   appointed by the ADC"; they are two rows here so each has its own card. The
   descriptions of the UCC, village and general-membership tiers, which Section
   3.1 does not describe, are taken from Clauses 2.9.1, 2.10.1 and 2.3.5. */
export const GOVERNANCE_TIERS = [
  ['Advisory Council', 'ADC', 'The strategic advisory and oversight body.'],
  ['Ethics and Grievances Committee', 'EGC', 'An independent body appointed by the ADC.'],
  ['Election Commission', 'EC', 'An independent body appointed by the ADC.'],
  ['Central Executive Committee', 'CEC', 'The principal executive body.'],
  ['Union Council Committees', 'UCC', 'Represent TNR at the union council level and coordinate the VGCs within that union council.'],
  ['Village Representatives', 'VGC', 'The Village Committees serve as the grassroots structure of TNR.'],
  ['General Membership and Volunteers', '', 'Members who do not hold an elected or appointed position serve as Volunteers of TNR.'],
];

export const REPORTING_INTRO =
  'The governance framework of TNR shall operate through a structured system of reporting, coordination and institutional oversight:';

export const REPORTING_LINES = [
  'Each Village Representative shall report to the UCC of their Union Council.',
  'Each UCC shall coordinate with and report to the CEC.',
  'The CEC shall serve as the principal executive body and shall be accountable to the ADC under Clause 2.5.11.',
  'The EGC and the EC shall report to the ADC in accordance with Clauses 2.6.14 and 2.7.8, but shall exercise their functions independently.',
  'The ADC shall coordinate with the CEC and, where necessary, with the UCCs on matters relating to governance and guidance, without interfering in routine administration.',
];

export const GOVERNING_DOCUMENTS = [
  'Chapter 1 – Vision, Mission and Manifesto',
  'Chapter 2 – Constitution',
  'Chapter 3 – Organisational Structure',
  'Chapter 4 – Eligibility Criteria for Leadership and Governance Positions',
  'Chapter 5 – Code of Conduct',
  'Chapter 6 – Election and Appointment Procedures',
  'Part VI – Policies and Regulations adopted from time to time',
];

// ── ADVISORY COUNCIL (Handbook, Article V and Section 4.1) ──
export const ADC_INTRO =
  'The ADC shall consist of individuals who can provide guidance, mentorship and institutional support to TNR.';

export const ADC_CRITERIA = [
  'Be a resident of Roundu.',
  'Be at least 27 years of age.',
  'Maintain independence from active partisan political leadership and avoid conflicts of interest arising from close familial relationships with political leaders.',
  "Possess substantial experience in education, academia, public service, business, community development, health, technology, entrepreneurship or another relevant field, preferably supported by a master's degree or higher qualification (18 years of education).",
  'Demonstrate integrity, professionalism and constructive community engagement.',
  'Be committed to the Vision, Mission and values of TNR.',
  'Support merit-based leadership and organisational development.',
  'Not have been found, under the Code of Conduct, to have committed a Serious Violation.',
];

// ── CENTRAL EXECUTIVE COMMITTEE (Handbook, Article VIII and Section 4.2) ──
export const CEC_ELECTED = ['President', 'Vice President', 'General Secretary', 'Information Secretary'];
export const CEC_APPOINTED = ['Finance Secretary', 'Legal Secretary', 'Social Media Coordinators', 'Female Coordinator', 'Technical Coordinator'];
export const CEC_POSITIONS = [...CEC_ELECTED, ...CEC_APPOINTED];

export const CEC_WOMEN =
  'Not less than thirty per cent (30%) of the members of the CEC shall be women, in accordance with Clause 2.12.8.';

export const CEC_NOTE =
  'Any change to the elected or appointed positions of the CEC shall require an amendment of Clauses 2.8.4 and 2.8.5 of the Constitution under Clause 2.17.1. The ADC may, however, after consultation with the CEC, create additional operational or advisory roles, which shall not be positions of the CEC and shall carry no vote in the CEC or on any amendment.';

// Section 4.3 — "To be eligible for any position in the CEC, a person must:"
export const CORE_LEADERSHIP_CRITERIA = [
  'Be a resident of Roundu.',
  'Be a Member of TNR in good standing under Clause 2.3.3.',
  'Be between 20 and 35 years of age.',
  'Maintain independence from active partisan political leadership and avoid conflicts of interest arising from close familial relationships with political leaders.',
  "Preferably hold, or be enrolled in, a bachelor's degree programme, or possess equivalent professional, technical, entrepreneurial or community leadership experience.",
  'Demonstrate commitment to youth development, community service and the objectives of TNR.',
  'Be able to devote sufficient time to organisational responsibilities.',
  'Support the non-partisan and inclusive nature of TNR.',
  'Not hold any position in the ADC, the EGC or the EC.',
  'Not have been found, under the Code of Conduct, to have committed a Serious Violation, and not be subject to any suspension or pending proceeding under the Code.',
];

/* Sections 4.4–4.12. `intro` is the sentence the Handbook opens the section
   with; `must` is the list of requirements where the Handbook gives one;
   `shall` is the list of responsibilities. */
export const OFFICE_BEARERS = [
  { role: 'President', section: '4.4',
    intro: 'In addition to the criteria in Section 4.3, the President must:',
    must: [
      'Demonstrate leadership through previous involvement in community, educational, professional, social or volunteer activities.',
      'Be capable of leading teams, coordinating activities and representing TNR.',
      'Present a clear vision and priorities for TNR during the election process.',
      'Promote unity, teamwork and constructive engagement among Members.',
    ],
    shallIntro: 'The President shall:',
    shall: [
      'Lead the CEC and preside over its meetings.',
      'Represent TNR in official matters, subject to the Constitution.',
      'Chair the Selection Panels referred to in Clause 2.12.5(a).',
      'Ensure the implementation of the decisions and annual work plan of the CEC.',
      'Submit an annual report on the activities of TNR to the ADC.',
    ] },
  { role: 'Vice President', section: '4.5',
    intro: 'In addition to the criteria in Section 4.3, the Vice President must be capable of supporting and assisting the President. The Vice President shall:',
    shall: [
      'Assist the President and coordinate organisational activities when required.',
      'Act on behalf of the President in the President’s absence.',
      'Coordinate with the UCCs as assigned by the CEC.',
    ] },
  { role: 'General Secretary', section: '4.6',
    intro: 'In addition to the criteria in Section 4.3, the General Secretary must possess strong organisational and communication skills. The General Secretary shall:',
    shall: [
      'Maintain the register of Members, minutes, attendance records and official documents of TNR.',
      'Issue notices of meetings of the CEC in accordance with Clause 2.11.2.',
      'Manage official correspondence and ensure the follow-up of decisions and activities.',
      'Provide the register of Members to the EC for the preparation of the electoral roll.',
    ] },
  { role: 'Finance Secretary', section: '4.7',
    intro: 'In addition to the criteria in Section 4.3, the Finance Secretary must demonstrate honesty, accountability and financial responsibility, and be capable of maintaining basic financial records. The Finance Secretary shall:',
    shall: [
      'Maintain accurate accounts and receipts of all funds and resources of TNR.',
      'Present quarterly financial reports to the CEC and an annual financial report to the ADC.',
      'Ensure compliance with Article VII of the Code of Conduct.',
    ] },
  { role: 'Information Secretary', section: '4.8',
    intro: 'In addition to the criteria in Section 4.3, Information Secretary must possess good communication and information-sharing skills. The Information Secretary shall:',
    shall: [
      'Disseminate organisational updates, announcements and reports accurately and in a timely manner.',
      'Ensure effective communication with Members, including, in the case of the female Information Secretary, outreach to women Members.',
    ] },
  { role: 'Legal Secretary', section: '4.9',
    intro: 'In addition to the criteria in Section 4.3, the Legal Secretary should preferably possess knowledge or experience in law, governance, public policy or organisational regulation. The Legal Secretary shall:',
    shall: [
      'Advise the CEC on compliance with the Constitution, the Code of Conduct and other governing documents.',
      'Maintain the authoritative record of this Handbook and all amendments to it.',
      'Guide the CEC on governance and procedural matters, without interfering in any matter before the EGC or the EC.',
    ] },
  { role: 'Social Media Coordinators', section: '4.10',
    intro: 'In addition to the criteria in Section 4.3, Social Media Coordinators must demonstrate basic digital communication and social media management skills. The Social Media Coordinators shall:',
    shall: [
      'Manage the official accounts of TNR in accordance with Clause 5.6.10.',
      'Promote TNR activities responsibly and professionally on digital platforms.',
      'Obtain the consent required by Article VI of the Code of Conduct, including the consent in Schedule D for images of women, before publishing any image or personal information, and keep a record of all consents received.',
    ] },
  { role: 'Female Coordinator', section: '4.11',
    intro: 'The Female Coordinator is a separate position from the Social Media Coordinators. In addition to the criteria in Section 4.3, the Female Coordinator must be a woman and must demonstrate commitment to the participation and empowerment of women and girls. The Female Coordinator shall:',
    shall: [
      'Promote the participation of women and girls in the activities and leadership of TNR.',
      'Coordinate with women members of the UCCs and VGCs and support their work.',
      'Advise the CEC on gender inclusion, and monitor compliance with Clause 2.12.8.',
      'Liaise with the female Focal Person under Clause 5.9.7 on matters affecting women and girls, without interfering in any matter before the EGC.',
      'Receive, with the Social Media Coordinators, the consents and removal requests under Schedule D, and exercise the power of removal under Clause 5.6.6.',
    ] },
  { role: 'Technical Coordinator', section: '4.12',
    intro: 'In addition to the criteria in Section 4.3, the Technical Coordinator must demonstrate sound knowledge and practical skills in artificial intelligence (AI), web development and the operation of digital platforms. The Technical Coordinator shall:',
    shall: [
      'Manage, maintain and secure the official website of TNR (www.mytnr.org), its official email accounts and other digital systems.',
      'Develop and maintain the digital tools, platforms and databases that support the programmes, membership records and communications of TNR.',
      'Apply artificial intelligence and other digital technologies responsibly to improve the efficiency, reach and impact of the work of TNR.',
      'Protect personal data and the security of the digital assets of TNR, in accordance with Article VI of the Code of Conduct.',
      'Work with the Information Secretary and the Social Media Coordinators on the technical aspects of the digital presence of TNR, and help build the digital skills of Members.',
    ] },
];

// Section 4.13 — Union Council and Village Committee office-bearers.
export const OTHER_OFFICE_BEARERS =
  'Not less than thirty per cent (30%) of the members of each UCC and VGC shall be women, in accordance with Clause 2.12.8.';

export const UC_VILLAGE_OFFICE_BEARERS = {
  intro: 'To be eligible for any position in a UCC or VGC, a person must:',
  must: [
    'Be a Member of TNR in good standing under Clause 2.3.3.',
    'Be a resident of the union council or village concerned.',
    'Be at least 18 years of age.',
    'Not hold any position in the ADC, the EGC or the EC.',
    'Satisfy, as far as applicable, the criteria in Section 4.3, which shall serve as guiding principles.',
  ],
  leadIntro: 'UC Leads and VC Leads must, in addition, demonstrate leadership through previous involvement in community, social or volunteer activities. Each UC Lead and VC Lead shall:',
  leadShall: [
    'Preside over the meetings of the UCC or VGC, as the case may be.',
    'Coordinate the implementation of TNR programmes within the union council or village.',
    'Chair the Selection Panels referred to in Clause 2.12.5.',
    'Report to the CEC (in the case of a UC Lead) or to the UCC (in the case of a VC Lead).',
  ],
};

// Clause 2.14.2.
export const GOVERNING_PRECEDENCE =
  "In the event of any inconsistency, this Constitution shall prevail over every other part of this Handbook, and Chapters 1 and 3 to 6 shall prevail over any policy or regulation adopted under Part VI.";

// Clause 2.5.10 — "The ADC shall:"
export const ADC_DUTIES = [
  "Provide guidance and mentorship to the Office-bearers and Members of TNR.",
  "Safeguard the integrity, values and continuity of TNR.",
  "Promote merit-based leadership and organisational development.",
  "Appoint the members of the EGC and the EC, and fill vacancies in those bodies.",
  "Review the performance of the CEC and decide upon the renewal of its term in accordance with Clause 2.12.10.",
  "Exercise constitutional oversight of electoral processes in accordance with Chapter 6, participate in the assessment of candidates and review the final list of candidates under Section 6.5, and otherwise refrain from interfering in the conduct of any election by the EC.",
  "Resolve governance disputes in accordance with Article XVI, provided that alleged violations of the Code of Conduct shall be referred to the EGC.",
  "Adopt policies and regulations under Part VI of this Handbook.",
  "Refrain from interfering in the routine administration and day-to-day affairs of the Executive Bodies.",
];

// Clauses of Article V, without their headings.
export const ADC_FACTS = [
  ["Composition", "The ADC shall consist of eleven (11) to thirteen (13) members, of whom not less than thirty per cent (30%) shall be women, with no maximum limit. In appointing members, preference shall be given to the representation of the union councils and of remote or underserved areas of Roundu in accordance with Clause 2.12.2."],
  ["Term", "Members of the ADC shall hold office for a renewable term of three (3) years and shall continue in office until their successors are appointed, unless they resign or vacate office under Clause 2.5.12."],
  ["Appointment", "Any vacancy in the ADC shall be filled by the ADC by consensus and consultation, failing which by a resolution supported by not less than two-thirds (2/3) of its total membership."],
  ["Chairperson", "The ADC shall, by consensus and consultation, appoint one of its members as Chairperson of the ADC. The Chairperson shall serve at the pleasure of the ADC and may be replaced by a majority decision of its total membership. The Chairperson shall preside over meetings of the ADC, convene special meetings when necessary, coordinate the affairs of the ADC, represent the ADC in official matters and, in the event of an equality of votes, exercise a casting vote."],
  ["Quorum and decisions", "The quorum for any meeting of the ADC shall be a simple majority (50% plus one) of its total membership for the time being. Unless this Handbook provides otherwise, decisions of the ADC shall be taken by a majority of the members present and voting. No recommendation, resolution or decision of the ADC shall be valid in the absence of a quorum."],
  ["Meetings", "The ADC shall meet at least once every three (3) months. Notice of every meeting shall be given to all members at least seven (7) days in advance, save that the Chairperson of the ADC may convene a special meeting on forty-eight (48) hours’ notice. The ADC may meet and vote in person or by electronic means."],
  ["Vacation of office", "Where a member of the ADC is absent from three (3) consecutive meetings of the ADC without prior notification or reasonable justification, the ADC shall give that member written notice and seven (7) days to show cause, after which the ADC may declare the office vacant and shall fill the vacancy in accordance with Clause 2.5.4."],
];

// Clause 2.5.11.
export const ADC_OVERSIGHT =
  "The ADC shall exercise oversight over all Office-bearers and Executive Bodies. The ADC may, suo motu or upon complaint, summon any Office-bearer to explain any failure to discharge the duties of that office, and, where it is the Review Authority, may act under Clause 2.12.15. Any matter alleging a breach of the Code of Conduct shall be referred to the EGC, which alone shall determine it in accordance with the Code of Conduct.";

// Clauses 2.8.1 and 2.8.2.
export const CEC_ROLE =
  "The CEC shall be the principal executive body of TNR. The CEC shall implement the programmes of TNR, coordinate its activities, manage its affairs, support the UCCs, and select the UC Leads in accordance with Clause 2.9.3.";

// ── ETHICS AND GRIEVANCES COMMITTEE (Handbook, Article VI) — selected clauses ──
export const EGC = [
  "Establishment. There shall be an Ethics and Grievances Committee (“EGC”), which shall be the body responsible for receiving, investigating and determining all ethical, disciplinary, safeguarding and grievance matters arising under this Constitution and the Code of Conduct.",
  "Composition. The EGC shall comprise three (3) members appointed by the ADC, ordinarily from amongst its own members, on the basis of merit, integrity, impartiality and suitability. The ADC shall, wherever practicable, ensure that at least one (1) member of the EGC is a woman.",
  "Chairperson. The ADC shall appoint one of the members of the EGC as Chairperson of the EGC. The Chairperson shall preside over all meetings, coordinate the proceedings of the EGC, and ensure the fair and timely handling of matters before it.",
  "Term of Office. Members of the EGC shall hold office for a term of two (2) years from the date of appointment and shall be eligible for reappointment. A member shall continue in office after the expiry of the term until a successor is appointed, and may complete any matter already before the EGC.",
  "Independence. No Member, Office-bearer or member of the ADC shall direct, interfere with, or attempt to influence the EGC in respect of any matter before it, other than through submissions made in the course of proceedings. Any such interference shall constitute a violation of the Code of Conduct.",
  "Confidentiality. The EGC shall address all matters fairly and confidentially. Information relating to any matter shall be shared strictly on a need-to-know basis, kept secure at all times, and disclosed only to the extent necessary to protect any person from harm, investigate the matter, implement a decision, conduct an appeal, or comply with the law.",
  "Disclosure to Authorities. Notwithstanding Clause 2.6.11, the EGC may refer matters and disclose relevant information, records or evidence to competent law enforcement or regulatory authorities where it has reasonable grounds to suspect a criminal offence or other unlawful conduct, or where such disclosure is required by law.",
  "Appeals. Decisions of the EGC shall be subject to appeal in accordance with Article XIII of the Code of Conduct.",
];

// ── CONSTITUTION (Handbook, Chapter 2) — verbatim, extracted by script ──
export const CONSTITUTION = [
  { section: "2.1", article: "Article I", title: "Name and Interpretation", clauses: [
    ["2.1.1", "Name. The name of the organisation shall be “Tehreek-e-Nojawanan Roundu (TNR)” (hereinafter “TNR” or the “Organisation”)."],
    ["2.1.2", "Definitions. In this Handbook, unless the context otherwise requires: (a) “ADC” means the Advisory Council constituted under Article V; (b) “Appointed Office-bearer” means an office-bearer selected under Clause 2.12.5; (c) “Appointing Authority” has the meaning given in Clause 2.12.5; (d) “CEC” means the Central Executive Committee constituted under Article VIII; (e) “Chairperson of the ADC” means the Chairperson appointed under Clause 2.5.6; (f) “Code of Conduct” or “Code” means the TNR Code of Conduct set out in Chapter 5 of this Handbook; (g) “Constitution” means this Chapter 2; (h) “Days” means calendar days; (i) “EC” means the Election Commission constituted under Article VII; (j) “EGC” means the Ethics and Grievances Committee constituted under Article VI; (k) “Elected Office-bearer” means an office-bearer of the CEC elected under Clause 2.8.4; (l) “Executive Body” means the CEC, a UCC or a VGC; (m) “Handbook” means this TNR Governance Handbook, including all its Chapters and Part VI; (n) “Member” means a person registered as a member of TNR under Clause 2.3.2; (o) “Office-bearer” means any person holding an elected or appointed position in an Executive Body; (p) “Related Person”, in relation to any person, means that person’s spouse, parent, child, sibling, grandparent, grandchild, uncle, aunt, first cousin or in-law; (q) “Selection Panel” means a panel constituted under Clause 6.11.2; (r) “UC Lead” means the head of a UCC selected under Clause 2.9.3; (s) “UCC” means a Union Council Committee constituted under Article IX; (t) “VC Lead” means the head of a VGC selected under Clause 2.10.2; and (u) “VGC” means a Village Committee constituted under Article X."],
    ["2.1.3", "Interpretation. In this Handbook: (a) headings are for convenience only and shall not affect interpretation; (b) words in the singular include the plural and vice versa, and words denoting any gender include all genders; (c) a reference to a Clause, Article, Section, Chapter or Schedule is a reference to that provision of this Handbook, unless otherwise stated; (d) “shall” denotes an obligation and “may” denotes a discretion; (e) in computing any period of days, the day of the act or event from which the period runs shall be excluded; and (f) this Handbook may be translated into Urdu and, where practicable, Balti, for the convenience of Members; in the event of any inconsistency, the English text shall prevail."],
  ]},
  { section: "2.2", article: "Article II", title: "Purpose", clauses: [
    ["2.2.1", "Purpose. TNR is a voluntary, non-partisan and not-for-profit youth organisation established to serve the people of Roundu through youth engagement, leadership development, volunteerism and community participation."],
    ["2.2.2", "Vision, Mission and Manifesto. The Vision, Mission, Strategic Priorities and Manifesto of TNR are set out in Chapter 1 of this Handbook and shall guide all activities of TNR."],
    ["2.2.3", "Independence. TNR shall remain independent of every political party, religious organisation and sectarian group, and its name, platform and resources shall be used only in accordance with Clause 5.3.2."],
  ]},
  { section: "2.3", article: "Article III", title: "Membership", clauses: [
    ["2.3.1", "Eligibility for Membership. Membership shall be open to the youth of Roundu who support the objectives, values and principles of TNR, subject to such age limits as the ADC may prescribe by regulation."],
    ["2.3.2", "Registration. A person shall become a Member upon submitting a membership registration form, containing a declaration that the applicant will abide by the Constitution and the Code of Conduct, and upon being entered in the register of Members maintained by the General Secretary. The CEC may refuse registration only on the ground that the applicant does not satisfy Clause 2.3.1 or on a ground referred to in Clause 2.3.7, by a written decision with reasons, against which the applicant may appeal to the ADC within fourteen (14) days."],
    ["2.3.3", "Good Standing. A Member is in good standing if that Member is registered and is not under suspension of membership imposed under the Code of Conduct. Only Members in good standing may vote, stand for election, be appointed to any office, or represent TNR."],
    ["2.3.4", "Obligations of Members. Every Member shall comply with the Constitution, the Code of Conduct and all other approved governing documents of TNR, and shall be bound by them by virtue of membership."],
    ["2.3.5", "Volunteers. Members who do not hold an elected or appointed position shall serve as Volunteers of TNR."],
    ["2.3.6", "Screening. TNR may require background checks, identity verification, references, declarations or safeguarding screening for any Member participating in activities involving children, vulnerable persons, finances, confidential information or any other sensitive responsibility, in addition to the requirements of Clause 5.5.4."],
    ["2.3.7", "Refusal or Termination of Volunteer Assignments. The CEC may refuse, suspend or terminate a volunteer assignment where safeguarding concerns, criminal conduct, fraud or other serious risks to TNR are identified. Where such action is taken as a disciplinary measure against a Member, it shall be taken only by the EGC in accordance with the Code of Conduct."],
    ["2.3.8", "Cessation of Membership. Membership shall cease upon written resignation, death, or expulsion under the Code of Conduct."],
  ]},
  { section: "2.4", article: "Article IV", title: "Organisational Structure", clauses: [
    ["2.4.1", "Bodies of TNR. TNR shall consist of: (a) the Advisory Council (ADC); (b) the Ethics and Grievances Committee (EGC); (c) the Election Commission (EC); (d) the Central Executive Committee (CEC); (e) the Union Council Committees (UCC); (f) the Village Committees (VGC); and (g) the General Membership and Volunteers."],
    ["2.4.2", "Independent Bodies. The EGC and the EC shall be appointed by, and report to, the ADC, but shall exercise their functions independently and impartially in accordance with Article VI and Article VII respectively."],
    ["2.4.3", "Reporting Lines. All bodies of TNR shall operate in accordance with the Reporting Lines and Coordination Framework set out in Section 3.2 of this Handbook."],
    ["2.4.4", "Accountability. Every Office-bearer and every body of TNR shall be subject to the oversight and accountability mechanisms prescribed in Clause 2.5.11, and no Office-bearer shall be exempt from accountability under this Constitution."],
  ]},
  { section: "2.5", article: "Article V", title: "Advisory Council", clauses: [
    ["2.5.1", "Composition. The ADC shall consist of eleven (11) to thirteen (13) members, of whom not less than thirty per cent (30%) shall be women, with no maximum limit. In appointing members, preference shall be given to the representation of the union councils and of remote or underserved areas of Roundu in accordance with Clause 2.12.2."],
    ["2.5.2", "Eligibility. Every member of the ADC shall satisfy the eligibility criteria set out in Section 4.1."],
    ["2.5.3", "Term of Office. Members of the ADC shall hold office for a renewable term of three (3) years and shall continue in office until their successors are appointed, unless they resign or vacate office under Clause 2.5.12."],
    ["2.5.4", "Appointment of Members. Any vacancy in the ADC shall be filled by the ADC by consensus and consultation, failing which by a resolution supported by not less than two-thirds (2/3) of its total membership."],
    ["2.5.5", "First Term. For the first term, the members of the ADC were appointed by consensus and consultation. The ADC is now formally constituted as the permanent Advisory Council of TNR and shall continue to function in accordance with this Article."],
    ["2.5.6", "Chairperson. The ADC shall, by consensus and consultation, appoint one of its members as Chairperson of the ADC. The Chairperson shall serve at the pleasure of the ADC and may be replaced by a majority decision of its total membership. The Chairperson shall preside over meetings of the ADC, convene special meetings when necessary, coordinate the affairs of the ADC, represent the ADC in official matters and, in the event of an equality of votes, exercise a casting vote."],
    ["2.5.7", "Quorum and Decisions. The quorum for any meeting of the ADC shall be a simple majority (50% plus one) of its total membership for the time being. Unless this Handbook provides otherwise, decisions of the ADC shall be taken by a majority of the members present and voting. No recommendation, resolution or decision of the ADC shall be valid in the absence of a quorum."],
    ["2.5.8", "Meetings. The ADC shall meet at least once every three (3) months. Notice of every meeting shall be given to all members at least seven (7) days in advance, save that the Chairperson of the ADC may convene a special meeting on forty-eight (48) hours’ notice. The ADC may meet and vote in person or by electronic means."],
    ["2.5.9", "Role. The ADC shall serve as the strategic advisory and oversight body of TNR."],
    ["2.5.10", "Functions. The ADC shall: (a) provide guidance and mentorship to the Office-bearers and Members of TNR; (b) safeguard the integrity, values and continuity of TNR; (c) promote merit-based leadership and organisational development; (d) appoint the members of the EGC and the EC, and fill vacancies in those bodies; (e) review the performance of the CEC and decide upon the renewal of its term in accordance with Clause 2.12.10; (f) exercise constitutional oversight of electoral processes in accordance with Chapter 6, participate in the assessment of candidates and review the final list of candidates under Section 6.5, and otherwise refrain from interfering in the conduct of any election by the EC; (g) resolve governance disputes in accordance with Article XVI, provided that alleged violations of the Code of Conduct shall be referred to the EGC; (h) adopt policies and regulations under Part VI of this Handbook; and (i) refrain from interfering in the routine administration and day-to-day affairs of the Executive Bodies."],
    ["2.5.11", "Oversight and Accountability Powers. The ADC shall exercise oversight over all Office-bearers and Executive Bodies. The ADC may, suo motu or upon complaint, summon any Office-bearer to explain any failure to discharge the duties of that office, and, where it is the Review Authority, may act under Clause 2.12.15. Any matter alleging a breach of the Code of Conduct shall be referred to the EGC, which alone shall determine it in accordance with the Code of Conduct."],
    ["2.5.12", "Vacation of Office by ADC Members. Where a member of the ADC is absent from three (3) consecutive meetings of the ADC without prior notification or reasonable justification, the ADC shall give that member written notice and seven (7) days to show cause, after which the ADC may declare the office vacant and shall fill the vacancy in accordance with Clause 2.5.4."],
  ]},
  { section: "2.6", article: "Article VI", title: "Ethics and Grievances Committee", clauses: [
    ["2.6.1", "Establishment. There shall be an Ethics and Grievances Committee (“EGC”), which shall be the body responsible for receiving, investigating and determining all ethical, disciplinary, safeguarding and grievance matters arising under this Constitution and the Code of Conduct."],
    ["2.6.2", "Composition. The EGC shall comprise three (3) members appointed by the ADC, ordinarily from amongst its own members, on the basis of merit, integrity, impartiality and suitability. The ADC shall, wherever practicable, ensure that at least one (1) member of the EGC is a woman."],
    ["2.6.3", "Eligibility. A person shall not be appointed, or continue to serve, as a member of the EGC if that person: (a) holds any position in an Executive Body or in the EC; (b) is the respondent in any pending proceeding under the Code of Conduct; (c) has, within the preceding five (5) years, been subject to suspension, removal from office or expulsion under the Code of Conduct; or (d) has been convicted by a court of competent jurisdiction of any offence involving violence, dishonesty, sexual misconduct or harm to a child."],
    ["2.6.4", "Chairperson. The ADC shall appoint one of the members of the EGC as Chairperson of the EGC. The Chairperson shall preside over all meetings, coordinate the proceedings of the EGC, and ensure the fair and timely handling of matters before it."],
    ["2.6.5", "Term of Office. Members of the EGC shall hold office for a term of two (2) years from the date of appointment and shall be eligible for reappointment. A member shall continue in office after the expiry of the term until a successor is appointed, and may complete any matter already before the EGC."],
    ["2.6.6", "Quorum and Decisions. The quorum of the EGC shall be three (3) members, and all decisions of the EGC shall be taken by a majority of its members. Where a member is recused or unable to act, a temporary member shall be appointed under Clause 5.10.3."],
    ["2.6.7", "Removal and Vacancies. A member of the EGC may be removed from office before the expiry of the term only for cause, following due process under Clause 5.10.6. Any vacancy shall be filled by the ADC within thirty (30) days. No act or proceeding of the EGC shall be invalid by reason only of a vacancy or a defect in the appointment of any member."],
    ["2.6.8", "Independence. No Member, Office-bearer or member of the ADC shall direct, interfere with, or attempt to influence the EGC in respect of any matter before it, other than through submissions made in the course of proceedings. Any such interference shall constitute a violation of the Code of Conduct."],
    ["2.6.9", "Functions and Powers. The EGC shall have the power to: (a) receive, assess and investigate complaints and concerns, including those referred by Focal Persons, and, where warranted, initiate proceedings on its own motion; (b) require any Member to appear before it, give information, and produce documents, records or electronic communications relevant to a matter; (c) order interim measures pending the determination of a matter; (d) determine whether a violation has occurred and impose disciplinary measures in accordance with the Code of Conduct; (e) facilitate the informal resolution of disputes by consent of the parties, where permitted by the Code of Conduct; (f) oversee the safeguarding and reporting arrangements established under the Code of Conduct; and (g) issue guidance on the application of the Code of Conduct."],
    ["2.6.10", "Duty to Cooperate. Every Member shall cooperate fully and truthfully with the EGC. Failure to cooperate without reasonable excuse, or the provision of false or misleading information, shall constitute a violation of the Code of Conduct."],
    ["2.6.11", "Confidentiality. The EGC shall address all matters fairly and confidentially. Information relating to any matter shall be shared strictly on a need-to-know basis, kept secure at all times, and disclosed only to the extent necessary to protect any person from harm, investigate the matter, implement a decision, conduct an appeal, or comply with the law."],
    ["2.6.12", "Disclosure to Authorities. Notwithstanding Clause 2.6.11, the EGC may refer matters and disclose relevant information, records or evidence to competent law enforcement or regulatory authorities where it has reasonable grounds to suspect a criminal offence or other unlawful conduct, or where such disclosure is required by law."],
    ["2.6.13", "Appeals. Decisions of the EGC shall be subject to appeal in accordance with Article XIII of the Code of Conduct."],
    ["2.6.14", "Annual Report. The EGC shall submit an annual report to the ADC stating the number and categories of matters received, their outcomes, and the state of compliance with the Code of Conduct, without disclosing the identity of any party or witness."],
    ["2.6.15", "Governing Provisions. The powers, procedures and jurisdiction of the EGC shall be governed by this Article and the Code of Conduct. In the event of any inconsistency, this Constitution shall prevail."],
  ]},
  { section: "2.7", article: "Article VII", title: "Election Commission", clauses: [
    ["2.7.1", "Establishment. There shall be an Election Commission (“EC”), which shall be responsible for the conduct of the electoral process for all elected positions of TNR, including general elections and by-elections, subject to the participation of members of the ADC in the assessment of candidates under Section 6.5."],
    ["2.7.2", "Composition. The EC shall comprise five (5) members appointed by the ADC on the basis of merit, integrity, impartiality and suitability. The ADC shall designate one of them as Chairperson of the EC and shall, wherever practicable, ensure that at least one (1) member of the EC is a woman."],
    ["2.7.3", "Eligibility. A person shall not be appointed, or continue to serve, as a member of the EC if that person: (a) holds any position in an Executive Body or in the EGC; (b) is, or intends to be, a candidate in any election to be conducted by the EC during that person’s term; (c) is the respondent in any pending proceeding under the Code of Conduct; or (d) has, within the preceding five (5) years, been subject to suspension, removal from office or expulsion under the Code of Conduct."],
    ["2.7.4", "Term of Office. Members of the EC shall hold office for a term of two (2) years from the date of appointment and shall be eligible for reappointment. A member shall continue in office after the expiry of the term until a successor is appointed, and may complete any election already in progress."],
    ["2.7.5", "Quorum and Decisions. The quorum of the EC shall be three (3) members. Decisions of the EC shall be taken by a majority of the members present and voting, and in the event of an equality of votes the Chairperson of the EC shall have a casting vote."],
    ["2.7.6", "Recusal. A member of the EC who is a Related Person of a candidate, or who is subject to any other ground of recusal under Clause 5.10.1, shall recuse themselves from all matters concerning the position for which that candidate stands. Where recusals leave fewer than three (3) members able to act, the ADC shall appoint temporary members for that matter."],
    ["2.7.7", "Independence and Impartiality. Members of the EC shall act impartially and shall not campaign for, endorse or oppose any candidate. Save as provided in Section 6.5, no Member, Office-bearer or member of the ADC shall direct, interfere with, or attempt to influence the EC in the conduct of any election. Any such interference shall constitute a violation of the Code of Conduct."],
    ["2.7.8", "Functions. The EC shall: (a) announce the election schedule in accordance with Clause 6.2.1; (b) prepare and publish the electoral roll; (c) invite, receive and verify nominations and Expressions of Interest; (d) assess and shortlist candidates, together with participating members of the ADC, in accordance with Section 6.5; (e) regulate the conduct of election campaigns; (f) conduct voting, counting and verification; (g) determine electoral complaints at first instance; (h) declare results; (i) conduct by-elections; and (j) maintain election records and submit a report to the ADC within thirty (30) days of the conclusion of each election."],
    ["2.7.9", "Removal. The ADC may, after giving the member concerned written notice and an opportunity to be heard, remove a member of the EC for partiality, persistent failure to perform the functions of the office, or loss of eligibility under Clause 2.7.3. An alleged breach of the Code of Conduct by a member of the EC shall be determined by the EGC."],
    ["2.7.10", "Procedures. The procedures of the EC shall be governed by this Article and Chapter 6 of this Handbook."],
  ]},
  { section: "2.8", article: "Article VIII", title: "Central Executive Committee", clauses: [
    ["2.8.1", "Status. The CEC shall be the principal executive body of TNR."],
    ["2.8.2", "Functions. The CEC shall implement the programmes of TNR, coordinate its activities, manage its affairs, support the UCCs, and select the UC Leads in accordance with Clause 2.9.3."],
    ["2.8.3", "Composition. The CEC shall consist of the positions set out in Section 4.2, comprising Elected Office-bearers and Appointed Office-bearers. The qualifications and responsibilities of each position are prescribed in Chapter 4."],
    ["2.8.4", "Elected Office-bearers. The President, the Vice President, the General Secretary and the Information Secretaries shall be elected by the Members in good standing in elections conducted by the EC in accordance with Chapter 6."],
    ["2.8.5", "Appointed Office-bearers. The Finance Secretary, Legal Secretary, Social Media Coordinators, Female Coordinator and Technical Coordinator shall be selected by a Selection Panel chaired by the President under Clause 2.12.5 and Section 6.11."],
    ["2.8.6", "Presiding Officer. The President shall preside at all meetings of the CEC and, in the President’s absence, the Vice President shall preside, subject to Clause 2.11.4."],
  ]},
  { section: "2.9", article: "Article IX", title: "Union Council Committees", clauses: [
    ["2.9.1", "Status. There shall be a UCC for each union council of Roundu, which shall represent TNR at the union council level and coordinate the VGCs within that union council."],
    ["2.9.2", "Composition. Each UCC shall consist of a UC Lead and such number of other members as the CEC may determine with the approval of the ADC, subject to Clause 2.12.8."],
    ["2.9.3", "Selection of UC Lead. The UC Lead shall be selected by the CEC through a Selection Panel chaired by the President in accordance with Section 6.11."],
    ["2.9.4", "Selection of Other Members. The other members of a UCC shall be selected by the UC Lead through a Selection Panel chaired by the UC Lead in accordance with Section 6.11."],
    ["2.9.5", "Functions. Each UCC shall implement the programmes of TNR within its union council, coordinate and support its VGCs, select the VC Leads in accordance with Clause 2.10.2, and report to the CEC."],
  ]},
  { section: "2.10", article: "Article X", title: "Village Committees", clauses: [
    ["2.10.1", "Status. The VGCs shall serve as the grassroots structure of TNR. A VGC shall be constituted for each village, or for such cluster of villages as the UCC may determine."],
    ["2.10.2", "Selection of VC Lead. The VC Lead shall be selected by the UCC through a Selection Panel chaired by the UC Lead in accordance with Section 6.11."],
    ["2.10.3", "Selection of Other Members. The other members of a VGC shall be selected by the VC Lead through a Selection Panel chaired by the VC Lead in accordance with Section 6.11, subject to Clause 2.12.8."],
    ["2.10.4", "Functions. Each VGC shall implement the programmes of TNR within its village or cluster and report to its UCC."],
  ]},
  { section: "2.11", article: "Article XI", title: "Proceedings of Executive Bodies", clauses: [
    ["2.11.1", "Frequency of Meetings. The CEC shall meet at least once every month, and each UCC and VGC shall meet at least once every two (2) months."],
    ["2.11.2", "Notice of Meetings. Notice of every meeting of an Executive Body shall be given to all its members in writing, including by electronic message, at least three (3) days before the meeting, save that an emergency meeting may be convened on twenty-four (24) hours’ notice."],
    ["2.11.3", "Quorum. The quorum for a meeting of an Executive Body shall be a simple majority (50% plus one) of its members for the time being in office. No decision, resolution or action of an Executive Body shall be valid in the absence of a quorum."],
    ["2.11.4", "Presiding Officer. Meetings of the CEC shall be presided over by the President, meetings of a UCC by the UC Lead, and meetings of a VGC by the VC Lead. In the absence of the presiding officer and of any designated deputy, the members present and constituting a quorum shall elect an acting presiding officer from amongst themselves for that meeting only."],
    ["2.11.5", "Decisions. Decisions of an Executive Body shall be taken by a majority of the members present and voting. In the event of an equality of votes, the presiding officer shall have a casting vote."],
    ["2.11.6", "Leave of Absence. A member unable to attend a meeting shall notify the presiding officer before the meeting, stating the reason. The presiding officer may grant leave of absence, and absence with leave so granted shall not count towards the ground in Clause 2.12.15(a)."],
    ["2.11.7", "Minutes and Attendance. Each Executive Body shall keep minutes of its meetings, recording attendance, leave granted and all decisions. The minutes and attendance record shall be evidence of the matters recorded for the purposes of Clause 2.12.15."],
  ]},
  { section: "2.12", article: "Article XII", title: "Elections, Appointments and Tenure", clauses: [
    ["2.12.1", "Eligibility. No person shall be elected or appointed to any office unless that person satisfies the eligibility criteria prescribed in Chapter 4."],
    ["2.12.2", "Regional Representation. No position in the CEC or the ADC shall be reserved for, or restricted to, any union council, village or area of Roundu. In the assessment, selection and appointment of candidates, preference shall be given to achieving representation of the different areas of Roundu where suitable candidates are available. Such preference shall not be applied where it would compromise the eligibility criteria in Chapter 4 or the suitability of the candidates, in which case the most competent candidates shall be selected."],
    ["2.12.3", "Positions Designated by Sex. Where a position is designated for a woman or for a man, only a person of that sex may stand for election or be appointed to that position."],
    ["2.12.4", "Elections. Elections to the positions of Elected Office-bearers shall be conducted by the EC in accordance with Article VII and Chapter 6."],
    ["2.12.5", "Appointments and Appointing Authorities. Appointed positions shall be filled through merit-based selection by a Selection Panel in accordance with Section 6.11. The Appointing Authority for each appointed position shall be: (a) for the Appointed Office-bearers of the CEC and for the UC Leads, the CEC, acting through a Selection Panel chaired by the President; (b) for the other members of a UCC, the UC Lead, acting through a Selection Panel chaired by the UC Lead; (c) for the VC Leads, the UCC, acting through a Selection Panel chaired by the UC Lead; and (d) for the other members of a VGC, the VC Lead, acting through a Selection Panel chaired by the VC Lead."],
    ["2.12.6", "Review of Appointments by the ADC. The ADC may review any appointment where concerns relating to conflict of interest, fairness, transparency or organisational integrity arise, and may set aside the appointment and direct a fresh selection."],
    ["2.12.7", "Oath of Office. Before assuming office, every Office-bearer, and every member of the ADC, the EGC and the EC, shall take and sign the Oath of Office in the form set out in Schedule A to Chapter 5. The Oath shall be administered by the Chairperson of the ADC or by a member of the ADC or an Office-bearer designated by the Chairperson. A person who has not taken the Oath shall not exercise any function of the office. Every such person holding office on the date of adoption of this Handbook shall take the Oath within thirty (30) days of that date."],
    ["2.12.8", "Representation of Women. Not less than thirty per cent (30%) of the members of the CEC, of each UCC and of each VGC shall be women, any fraction being rounded up to the next whole number. To give effect to this requirement: (a) every Appointing Authority shall, before making any appointment, determine the number of positions required to meet the minimum representation of women, taking into account the positions already held by women; (b) where the minimum has not been met, the call for Expressions of Interest for such number of positions shall be open to women only; (c) where no eligible woman applies, the position shall remain reserved for a woman and shall be re-advertised at least once every sixty (60) days until filled, and the Appointing Authority may assign temporary responsibility for it in the meantime; and (d) no Executive Body shall be regarded as improperly constituted, and no decision of it shall be invalid, by reason only of a vacancy in a reserved position while the procedure in this Clause is being followed."],
    ["2.12.9", "Term of the CEC. The term of the CEC shall be one (1) year from the date on which it assumes office."],
    ["2.12.10", "Renewal of the Term of the CEC. Not later than thirty (30) days before the expiry of the term of the CEC, the ADC shall review the performance and track record of the CEC and shall: (a) where it is satisfied, by resolution renew the term of the CEC once for a further period of one (1) year; or (b) where it is not satisfied, send a written and reasoned recommendation to the EC to announce the election schedule, whereupon the EC shall proceed under Clause 6.2.1. In renewing the term of the CEC, the ADC may decline to renew the term of any individual Office-bearer whose performance is unsatisfactory, and that office shall be filled under Clause 2.12.20 or Clause 2.12.21, as the case may be. The term of the CEC shall not be renewed more than once, and upon the expiry of a renewed term a general election shall be held."],
    ["2.12.11", "Continuation in Office. The outgoing CEC shall continue in office until the newly elected CEC assumes office, for a period not exceeding sixty (60) days after the expiry of its term, during which it shall conduct only routine business."],
    ["2.12.12", "Term of UCCs and VGCs. The term of every UCC and VGC shall be coterminous with the term of the CEC in office when it was constituted and, where that term is renewed under Clause 2.12.10, shall continue for the renewed term unless the relevant Appointing Authority decides otherwise. Its members shall continue in office until their successors are appointed, and a newly constituted CEC shall complete the selection of UC Leads within sixty (60) days of assuming office."],
    ["2.12.13", "Limit on Terms. No person shall hold the same office in any Executive Body for more than two (2) terms, whether consecutive or non-consecutive. A renewed term under Clause 2.12.10 shall count as a separate term. Service of less than six (6) months to fill a vacancy shall not count as a term."],
    ["2.12.14", "Probation. The first three (3) months of the first term of every Office-bearer in any office, whether elected or appointed, shall constitute a probationary period. A renewed term, or a further term in the same office, shall not be subject to probation. At the end of that period, the Review Authority shall review the performance and conduct of the Office-bearer in accordance with Section 6.12 and shall either confirm the Office-bearer in office or remove the Office-bearer under Clause 2.12.15. For the purposes of this Article, the “Review Authority” means: (a) for an Elected Office-bearer, the ADC; and (b) for an Appointed Office-bearer, a Selection Panel of the relevant Appointing Authority, constituted in accordance with Clause 6.11.2 for that purpose."],
    ["2.12.15", "Grounds for Removal. An Office-bearer may be removed from office by the Review Authority, at any time during the term, where the Office-bearer: (a) is absent from three (3) consecutive meetings of the Executive Body without prior notice and justification of absence in accordance with Clause 2.11.6; (b) persistently fails, neglects or delays to perform the responsibilities of the office, despite written notice to remedy the failure; (c) ceases to satisfy the eligibility criteria for the office; or (d) is found, at the end of the probationary period under Clause 2.12.14, to have performed unsatisfactorily. Removal as a disciplinary measure for a violation of the Code of Conduct shall be imposed only by the EGC under Clause 5.12.1."],
    ["2.12.16", "Removal Procedure. Removal under Clause 2.12.15 shall be effected in accordance with the procedure in Section 6.12. The removal of an Elected Office-bearer shall require a resolution supported by not less than two-thirds (2/3) of the total membership of the ADC."],
    ["2.12.17", "Appeal against Removal. An Appointed Office-bearer removed under Clause 2.12.15 may appeal to the ADC within fourteen (14) days of receiving the decision. The ADC shall decide the appeal within thirty (30) days, and its decision shall be final."],
    ["2.12.18", "Resignation. An Elected Office-bearer may resign by written notice to the Chairperson of the ADC, and an Appointed Office-bearer by written notice to the chair of the relevant Selection Panel. A resignation shall take effect fourteen (14) days after receipt of the notice, or on such earlier date as the recipient accepts in writing."],
    ["2.12.19", "Vacancies. A vacancy shall arise upon the resignation, removal, death or incapacity of an Office-bearer, upon the Office-bearer ceasing to be eligible, or upon any other circumstance resulting in the office becoming vacant."],
    ["2.12.20", "Vacancy in an Elected Office. Where the office of an Elected Office-bearer becomes vacant, the EC shall conduct a by-election in accordance with Section 6.13. Pending the by-election, the ADC shall assign temporary responsibility for that office, by written resolution, to such person as the ADC deems suitable. Where less than three (3) months of the term remain, no by-election shall be held, and the temporary arrangement shall continue until the end of the term."],
    ["2.12.21", "Vacancy in an Appointed Office. Where the office of an Appointed Office-bearer becomes vacant, the Appointing Authority shall fill the vacancy through a fresh selection under Section 6.11 within forty-five (45) days, and may assign temporary responsibility for that office in the meantime."],
    ["2.12.22", "Remainder of Term. A person elected or appointed to fill a vacancy shall hold office for the remainder of the original term."],
    ["2.12.23", "Handover. Every person ceasing to hold any office shall, within fourteen (14) days, hand over to the successor, or to a person designated by the relevant body, all records, funds, property, accounts, passwords and credentials of TNR in that person’s possession. Failure to do so shall constitute a violation of the Code of Conduct."],
  ]},
  { section: "2.13", article: "Article XIII", title: "Finance and Records", clauses: [
    ["2.13.1", "Bank Account. All funds of TNR shall be held in a bank account opened in the name of TNR and operated by the joint signatures of the Finance Secretary and either the President or the General Secretary. No funds of TNR shall be held in the personal account of any person."],
    ["2.13.2", "Financial Year. The financial year of TNR shall run from 1 July to 30 June."],
    ["2.13.3", "Budget and Expenditure. The CEC shall approve an annual budget at the beginning of each financial year. Any expenditure outside the approved budget, or above such limit as the ADC may prescribe, shall require a prior resolution of the CEC."],
    ["2.13.4", "Annual Accounts. The Finance Secretary shall prepare annual accounts within sixty (60) days of the end of each financial year. The accounts shall be approved by the CEC and submitted to the ADC, which may appoint an independent reviewer who is not an Office-bearer to examine them. A summary of the annual accounts shall be made available to Members."],
    ["2.13.5", "Records. The register of Members, the minutes of all bodies, the accounts and all agreements of TNR shall be preserved for not less than five (5) years."],
  ]},
  { section: "2.14", article: "Article XIII", title: "Governing Documents", clauses: [
    ["2.14.1", "Governing Documents. The following shall form the governance framework of TNR: (a) Chapter 1 – Vision, Mission and Manifesto; (b) Chapter 2 – Constitution; (c) Chapter 3 – Organisational Structure; (d) Chapter 4 – Eligibility Criteria for Leadership and Governance Positions; (e) Chapter 5 – Code of Conduct; (f) Chapter 6 – Election and Appointment Procedures; and (g) Part VI – Policies and Regulations adopted from time to time."],
    ["2.14.2", "Precedence. In the event of any inconsistency, this Constitution shall prevail over every other part of this Handbook, and Chapters 1 and 3 to 6 shall prevail over any policy or regulation adopted under Part VI."],
  ]},
  { section: "2.15", article: "Article XIV", title: "Partnerships and External Relations", clauses: [
    ["2.15.1", "Collaboration. TNR may collaborate with governmental institutions, educational institutions, non-governmental organisations, community organisations and private entities where such collaboration is consistent with the Vision, Mission and objectives of TNR."],
    ["2.15.2", "Approval. No partnership, memorandum of understanding, sponsorship agreement or joint initiative shall bind TNR unless approved by the CEC and endorsed by the ADC."],
    ["2.15.3", "Independence. No partnership shall compromise the independence, non-partisan nature or reputation of TNR, and every partnership involving children or vulnerable persons shall comply with Clause 5.5.6."],
    ["2.15.4", "Records. All formal agreements shall be documented in writing and maintained within the official records of TNR."],
  ]},
  { section: "2.16", article: "Article XV", title: "Dispute Resolution", clauses: [
    ["2.16.1", "Governance Disputes. Governance disputes, including disputes concerning the powers of any body or the interpretation of this Constitution, that cannot be resolved through consultation shall be referred to the ADC, whose decision shall be final."],
    ["2.16.2", "Conduct Matters. Matters relating to the conduct of any Member shall be governed by the Code of Conduct and determined by the EGC."],
    ["2.16.3", "Electoral Disputes. Disputes relating to any election shall be determined in accordance with Section 6.9."],
  ]},
  { section: "2.17", article: "Article XVI", title: "Amendments", clauses: [
    ["2.17.1", "Amendment of the Constitution. This Constitution may be amended by a weighted vote in which the ADC shall hold seventy per cent (70%) and the Elected Office-bearers of the CEC thirty per cent (30%) of the total voting weight. An amendment shall be adopted only where the combined weighted vote in favour is not less than two-thirds (2/3) of the total voting weight."],
    ["2.17.2", "Voting Rights on Amendments. Only the members of the ADC and the Elected Office-bearers of the CEC shall be entitled to vote on any amendment under this Article. Appointed Office-bearers shall have no vote on any amendment."],
    ["2.17.3", "Calculation of the Weighted Vote. The voting weight of each body shall be divided equally among its members entitled to vote, so that each member of the ADC carries seventy per cent (70%) divided by the total membership of the ADC, and each Elected Office-bearer carries thirty per cent (30%) divided by the total number of Elected Office-bearers. A member who is absent or abstains, and any vacant office, shall be counted as not voting in favour. Votes may be cast at a meeting or by verifiable written or electronic means."],
    ["2.17.4", "Amendment of Other Chapters. Chapters 1 and 3 to 6 of this Handbook, and any policy or regulation under Part VI, may be amended by a resolution of the ADC supported by not less than two-thirds (2/3) of its total membership, after consultation with the Elected Office-bearers of the CEC. No such amendment shall be valid to the extent of its inconsistency with this Constitution."],
    ["2.17.5", "Commencement of Amendments. Approved amendments shall take effect immediately unless otherwise specified, but shall not affect any proceeding pending before the EGC or the EC at the date of the amendment."],
  ]},
  { section: "2.18", article: "Article XVII", title: "Dissolution", clauses: [
    ["2.18.1", "Dissolution. TNR may be dissolved only upon the approval of not less than three-fourths (3/4) of the ADC and three-fourths (3/4) of the Elected Office-bearers of the CEC, provided that all members of the ADC and all Elected Office-bearers have either participated in the decision or submitted a valid proxy vote through a verifiable written declaration."],
    ["2.18.2", "Assets. Upon dissolution, any remaining assets or resources shall be utilised for community-benefit purposes consistent with the objectives of TNR, and no asset shall be distributed to any Member or Office-bearer."],
  ]},
];

// ── CODE OF CONDUCT (Handbook, Chapter 5) ──
export const CONDUCT_PREAMBLE =
  "WHEREAS Tehreek-e-Nojawanan Roundu is committed to ensuring that no person associated with it in any capacity is subjected to any practice that infringes upon human dignity, and that all its activities are conducted in accordance with the highest standards of honesty, integrity and responsibility; AND WHEREAS TNR recognises its particular duty of care towards the children, young people and vulnerable persons who take part in or are affected by its activities; NOW, THEREFORE, this Code of Conduct is adopted to define the values and standards that shall govern the conduct of every person associated with TNR, irrespective of status or position, and to establish a mechanism for reporting, determining and remedying breaches of those standards.";

// Articles I–XV — verbatim, extracted by script. The Schedules (forms) are in the PDF.
export const CODE_OF_CONDUCT = [
  { section: "5.1", article: "Article I", title: "Preliminary", clauses: [
    ["5.1.1", "Title and Commencement. This Code may be cited as the TNR Code of Conduct 2026 and shall come into force on the date of its adoption by resolution of the ADC (the “Effective Date”)."],
    ["5.1.2", "Definitions. Terms defined in Clause 2.1.2 shall have the same meanings in this Code. In addition, in this Code, unless the context otherwise requires: (a) “Child” means any person under the age of eighteen (18) years; (b) “Complainant” means a person who lodges a complaint or reports a concern under this Code; (c) “Focal Person” means a person designated under Clause 5.9.7; (d) “Guest” means any person who is not a Member and who attends or visits a TNR activity, including a speaker, journalist, photographer, donor or representative of another organisation; (e) “Informed Consent” means the free, conscious and fully understood agreement of a person to a particular act or use, given with knowledge of its purpose and consequences, and expressed in writing, by thumb impression, or orally in the presence of a witness or by recording; (f) “Participant” means any person, other than a Member, who takes part in or benefits from a TNR activity; (g) “Partner” means any organisation or person with which TNR jointly organises, funds or delivers an activity; (h) “Respondent” means a person against whom a complaint is made or proceedings are initiated; (i) “Review Committee” means a committee formed under Clause 5.13.3; (j) “Safeguarding” means the measures taken by TNR to ensure that its Members, activities and communications do no harm to any person, and in particular do not expose any Child or Vulnerable Person to abuse, exploitation or risk of harm; (k) “Serious Violation” means a violation described in Clause 5.8.2; and (l) “Vulnerable Person” means any person aged eighteen (18) years or above who, by reason of disability, illness, age or circumstance, is unable to protect themselves from harm or exploitation."],
    ["5.1.3", "Purpose. The purpose of this Code is to establish the ethical framework within which TNR operates, to set out the standards of conduct expected of all persons to whom it applies, and to provide a fair and effective mechanism for the reporting and determination of breaches."],
    ["5.1.4", "Application. This Code shall apply equally to all Members of TNR, including Volunteers, Office-bearers, founding members, core leadership and members of the ADC, the EGC and the EC, and to any person acting on behalf of TNR. Guests and Partners shall be bound by Clauses 5.5.5 and 5.5.6, and shall be subject to the measures in Clause 5.12.8."],
    ["5.1.5", "Scope of Conduct. This Code shall apply to the conduct of a Member, whether within or outside TNR activities: (a) at, or in connection with, any meeting, event, activity or project of TNR; (b) on any communication channel, group or platform operated by or associated with TNR, including messaging groups and social media accounts; (c) outside TNR activities, where the conduct is directed at another Member, a Participant or a Child in connection with TNR; and (d) in any setting, where the Member is identifiable as associated with TNR and the conduct materially harms the reputation or objectives of TNR, or constitutes a criminal offence."],
    ["5.1.6", "Non-Retrospectivity. This Code shall not apply to conduct occurring before the Effective Date, save where such conduct continues after the Effective Date."],
    ["5.1.7", "Relationship with the Constitution and the Law. This Code shall be read together with the Constitution, and in the event of any inconsistency the Constitution shall prevail. Nothing in this Code limits the oversight of the ADC under Clause 2.5.11, provided that any alleged breach of this Code shall be determined only in accordance with this Code. Nothing in this Code derogates from any law for the time being in force."],
    ["5.1.8", "Binding Effect and Oath of Office. Every Member is bound by this Code by virtue of membership under Clause 2.3.4, whether or not that Member has signed any document. Every person required by Clause 2.12.7 to take the Oath of Office shall do so in the form set out in Schedule A, and the failure or refusal to take the Oath shall not exempt that person from this Code."],
  ]},
  { section: "5.2", article: "Article II", title: "Guiding Principles", clauses: [
    ["5.2.1", "Human Dignity and Fundamental Rights. TNR shall respect the fundamental rights of every person associated with it, as guaranteed by the Constitution of the Islamic Republic of Pakistan and recognised in the international instruments to which Pakistan is a party, including the Convention on the Rights of the Child, the Convention on the Elimination of All Forms of Discrimination against Women and the Convention on the Rights of Persons with Disabilities."],
    ["5.2.2", "Do No Harm. TNR and its Members shall ensure that its activities, communications and conduct do not cause harm, whether direct or indirect, intentional or unintended, to any Member, Participant or community. In any matter concerning a Child or Vulnerable Person, the best interests of that person shall be the paramount consideration."],
    ["5.2.3", "Respect for Local Customs and Traditions. Members shall respect the customs, traditions and cultural values of the communities of Roundu, save where doing so would conflict with the law, the Constitution or this Code, in which case the law, the Constitution and this Code shall prevail."],
    ["5.2.4", "Responsible Exercise of Authority. Authority conferred by any office in TNR shall be exercised solely for the proper conduct of TNR affairs, with fairness and discernment, and shall not be used to obtain any personal advantage or to abuse, harass, intimidate or exploit any person. Office-bearers shall recognise their representative role on behalf of TNR and shall set a personal example of the standards required by this Code."],
    ["5.2.5", "Commitment to Roundu. Members may hold different beliefs, opinions and affiliations; however, the interests of Roundu and the objectives of TNR shall take precedence over personal, political, sectarian, tribal or group interests in the conduct of TNR affairs. Nothing in this Clause shall restrict the lawful expression of opinion or good-faith criticism protected under Clause 5.3.6."],
    ["5.2.6", "Shared Responsibility. Every Member shares responsibility for upholding this Code, for preventing misconduct, and for reporting concerns in accordance with Article IX."],
  ]},
  { section: "5.3", article: "Article III", title: "General Standards of Conduct", clauses: [
    ["5.3.1", "Respect and Dignity. All Members shall treat one another, Participants, Guests and members of the public with dignity, courtesy and respect. Harassment, sexual harassment, bullying, discrimination, intimidation, threats, defamation and personal attacks, as defined in Article IV where applicable, are prohibited."],
    ["5.3.2", "Non-Partisanship. Members are free to maintain personal political views and affiliations; however: (a) the name, logo, platform, resources, events or activities of TNR shall not be used to promote, campaign for, endorse or oppose any religious organisation, social forum, political party, politician or candidate for public office; (b) no Member shall state or imply that a personal political view or affiliation is held or endorsed by TNR; and (c) an Office-bearer who becomes a candidate for public office, or who assumes office in a political party, shall notify the ADC in writing within seven (7) days and shall step aside from their TNR office for the duration of any election campaign in which they are a candidate, during which temporary responsibility for that office may be assigned in the manner provided in Clause 2.12.20 or Clause 2.12.21, as the case may be."],
    ["5.3.3", "Prohibition of Sectarianism, Discrimination and Hate Speech. Members shall uphold mutual respect and non-discrimination. Any form of tribal, ethnic, regional, sectarian, religious, gender-based or personal hatred, discrimination, incitement or divisive conduct, whether in speech, writing, images or online content, is strictly prohibited."],
    ["5.3.4", "Responsible Conduct and Representation. Members representing TNR in meetings, events, public forums, media engagements or on social media shall conduct themselves responsibly and consistently with the values and reputation of TNR. No Member shall make any public statement on behalf of TNR unless authorised to do so by the President or the CEC."],
    ["5.3.5", "Constructive Dialogue. Members shall address disagreements through respectful discussion, reasoned argument and constructive criticism. Differences of opinion shall not be used to create hostility, division or personal conflict within TNR."],
    ["5.3.6", "Protection of Good-Faith Expression. The expression of opinion, the criticism of decisions or policies of TNR, and the reporting of suspected wrongdoing, when made in good faith, in a respectful manner and through appropriate channels, shall not constitute a violation of this Code."],
    ["5.3.7", "Compliance with the Law. All activities of TNR shall be conducted in strict compliance with the law. All dealings with Partners, suppliers, public authorities and other stakeholders shall be fair, honest and in accordance with any agreement entered into and with applicable laws and regulations."],
    ["5.3.8", "Personal Conflicts of Interest. A Member who has a personal, financial, family or other interest in any matter under consideration by any body of TNR shall disclose that interest to that body and shall not participate in any decision on that matter."],
    ["5.3.9", "Intoxicants and Weapons. No Member or Guest shall possess, consume, supply or be under the influence of any narcotic, intoxicant or illegal substance, or carry any weapon, at or in connection with any TNR activity."],
  ]},
  { section: "5.4", article: "Article IV", title: "Harassment, Bullying and Discrimination", clauses: [
    ["5.4.1", "Bullying. “Bullying” means repeated offensive, intimidating, malicious or insulting behaviour, or an abuse or misuse of power, which is intended to or has the effect of undermining, humiliating, denigrating or injuring the recipient. Bullying may occur in person or through written or electronic communication, and includes spreading malicious rumours, ridiculing or demeaning a person, deliberate exclusion or isolation, unfair treatment, and overbearing supervision or other misuse of position."],
    ["5.4.2", "Conduct Not Constituting Bullying. Reasonable direction or supervision of a TNR activity, fair and respectful feedback on the performance of a responsibility (including a review under Clause 2.12.14), and genuine differences of opinion shall not in themselves constitute bullying, provided that they are not conducted in a humiliating or demeaning manner."],
    ["5.4.3", "Discrimination. “Discrimination” means any direct or indirect distinction, exclusion or less favourable treatment of a person on the basis of sex, age, disability, ethnicity, tribe, caste or class, region, language, religion or sect, marital or social status, economic status, political belief, or any other personal characteristic, which has the purpose or effect of impairing that person’s equal participation in TNR."],
    ["5.4.4", "Harassment. “Harassment” means any unwanted conduct, whether verbal, written, non-verbal, physical or electronic, which has the purpose or effect of violating a person’s dignity or creating an intimidating, hostile, degrading, humiliating or offensive environment for that person, including offensive jokes, abusive language, name-calling, physical threats, offensive gestures, the display or circulation of offensive material, and campaigns of hostility or deliberate silence."],
    ["5.4.5", "Sexual Harassment. “Sexual Harassment” means any unwelcome sexual advance, request for sexual favours, or other verbal, written, non-verbal, physical or electronic conduct of a sexual nature, including: (a) sexually suggestive remarks, jokes, questions or comments about a person’s body, appearance or private life; (b) sending or displaying sexually suggestive messages, images or material; (c) leering, staring or suggestive gestures; (d) unwelcome touching, patting, pinching or other physical contact; and (e) any conduct by which acceptance or rejection of such behaviour is made a condition of participation, advancement or benefit within TNR. This Clause shall be interpreted consistently with the laws on protection against harassment for the time being in force in Pakistan."],
    ["5.4.6", "Effect Rather than Intention. Whether conduct constitutes harassment, sexual harassment or bullying shall be determined having regard to its effect on the recipient and to whether a reasonable person would regard it as offensive, and not solely by reference to the intention of the person responsible."],
    ["5.4.7", "Victimisation. “Victimisation” means any detrimental treatment of a person because that person has made, supported or is suspected of intending to make a complaint or report under this Code, has given evidence in any proceeding, or has refused to participate in conduct prohibited by this Code."],
    ["5.4.8", "Harassment by Guests or Third Parties. Where a Member or Participant is subjected to harassment by a Guest, Partner or other third party in connection with a TNR activity, the matter shall be reported under Article IX, and TNR shall take all reasonable steps to protect that person and to address the conduct in accordance with Clause 5.12.8."],
  ]},
  { section: "5.5", article: "Article V", title: "Safeguarding Children and Vulnerable Persons", clauses: [
    ["5.5.1", "Commitment. TNR shall not tolerate any form of abuse, neglect or exploitation of any Child or Vulnerable Person by any Member, Guest or Partner, and shall take all reasonable measures to ensure that its activities are safe for them."],
    ["5.5.2", "Prohibited Conduct. No Member shall: (a) sexually abuse or sexually exploit any Child or Vulnerable Person, or engage in any sexual activity or sexual communication with a Child, irrespective of any local custom; mistaken belief as to the age of a Child shall not be a defence; (b) engage in any violent, abusive, humiliating, degrading or exploitative behaviour towards a Child or Vulnerable Person; (c) use inappropriate language or behaviour towards a Child or Vulnerable Person, or persuade such a person to engage in any activity that is unsafe, unlawful or inappropriate; (d) create, obtain, possess, view or distribute any indecent image of a Child or Vulnerable Person; (e) initiate or maintain private or one-to-one contact with a Child, whether in person or through private messaging, that is unrelated to a TNR activity or is concealed from the Child’s parent or guardian; or (f) act in any manner that places a Child or Vulnerable Person at risk of harm."],
    ["5.5.3", "Activities Involving Children. Where a TNR activity involves Children: (a) the organisers shall assess and take reasonable measures to address the risks to Children before the activity is held; (b) the written or recorded consent of a parent or guardian shall be obtained, in the form set out in Schedule C, for any activity involving travel, overnight stay, or the use of the Child’s image or personal information; (c) at least two (2) responsible adult Members shall be present and responsible for supervision at all times; and (d) where girls take part, at least one (1) of the responsible adult Members shall, wherever practicable, be a woman."],
    ["5.5.4", "Suitability of Members Working with Children. A Member assigned any responsibility involving direct contact with Children shall, before assuming that responsibility, provide a written declaration stating whether they have been the subject of any criminal conviction or disciplinary action relating to violence, abuse, harassment or exploitation. TNR shall not knowingly assign such responsibility to any person with a history of such conduct."],
    ["5.5.5", "Guests. Every Guest attending a TNR activity involving Children or Vulnerable Persons shall be informed of the relevant requirements of this Code, shall be accompanied by a responsible Member at all times, and shall not photograph, record or interview any Child or Vulnerable Person except in accordance with Article VI."],
    ["5.5.6", "Partners. Any agreement with a Partner for an activity involving Children or Vulnerable Persons shall require the Partner to comply with this Article, or with a safeguarding policy of an equivalent standard, and to report to TNR any safeguarding concern arising in the course of the activity."],
  ]},
  { section: "5.6", article: "Article VI", title: "Privacy, Images and Digital Conduct", clauses: [
    ["5.6.1", "Consent to Use of Personal Information. No person’s photograph, personal information, contact details or other identifiable data shall be published, shared or used in official communications, on social media, in promotional materials or in third-party publications without that person’s Informed Consent, except where required by law or, in the case of contact details used solely for internal communication within TNR, where approved in writing by the President."],
    ["5.6.2", "Children and Persons Unable to Read. Where the person is a Child, the Informed Consent of a parent or guardian shall also be obtained. Where a person or their parent or guardian is unable to read, the contents of the consent shall be explained to them in a language they understand, and their consent may be given by thumb impression or orally in the presence of a witness or by recording."],
    ["5.6.3", "Ethical Use of Images. All photographs, recordings and stories relating to any person shall: (a) respect that person’s dignity and shall not depict them in a degrading, exploitative, indecent or inappropriate manner; (b) not disclose names, addresses, schools or other details that could identify or endanger a Child or a person who has experienced abuse; and (c) be used only for the purpose for which consent was given, and official images shall not be posted on any personal account without authorisation."],
    ["5.6.4", "Images of Women and Girls. No photograph or recording in which a woman is identifiable, including an individual photograph (headshot) and a group or meeting photograph, shall be published on any TNR platform unless that woman has, before publication, signed the consent in Schedule D, including the declaration that she has obtained the permission of her family or guardian. Where the person is a girl under eighteen (18) years of age, the consent in Schedule C shall be obtained instead. In any group photograph, a woman who has not given such consent shall not be identifiable in the published image."],
    ["5.6.5", "Withdrawal of Consent and Removal of Published Material. A person may withdraw consent at any time by written notice, whereupon TNR shall make no further use of the material concerned. Material published before the withdrawal in accordance with a valid written consent shall not be removed, save where: (a) the person submits a written request stating a valid reason for removal, together with a written statement acknowledging that the consent was validly given and expressing regret for seeking to reverse it, in the form set out in Part 2 of Schedule D or, in the case of any person to whom Schedule D does not apply, in a substantially similar written form; or (b) the material was published in breach of this Code. For the purposes of this Clause, a valid reason includes a risk to the safety, dignity or wellbeing of the person depicted, a material change in that person’s personal or family circumstances, and the misuse of the material by any third party. Where a valid reason is established, the material shall be removed from platforms under the control of TNR within seven (7) days."],
    ["5.6.6", "Removal on Grounds of Safety. Notwithstanding Clause 5.6.5, where there is a credible risk to the safety of any person depicted in published material, the President or the Female Coordinator of the CEC shall cause that material to be removed immediately, and no statement under Clause 5.6.5(a) shall be required."],
    ["5.6.7", "Limitation of Responsibility. Where material has been published in accordance with a valid consent given under this Article, TNR shall not be responsible for any consequence arising from that publication, including any reproduction, sharing or misuse of the material by third parties beyond the control of TNR, save to the extent that such consequence results from a breach of this Code or of the law by TNR or any of its Office-bearers."],
    ["5.6.8", "Confidential Information. Members who obtain personal or confidential information through their role in TNR shall use it only for the purpose for which it was provided and shall not disclose it to any unauthorised person."],
    ["5.6.9", "Digital Conduct. No Member shall use any TNR platform, group, account or device, or any personal device or account in connection with TNR, to create, access, store or circulate any unlawful, obscene, defamatory or offensive content, or to gain unauthorised access to any TNR account or system. Members shall observe the Prevention of Electronic Crimes Act, 2016, and any other law applicable to electronic communications."],
    ["5.6.10", "Official Accounts. All official TNR social media accounts, messaging groups and digital records are the property of TNR. Their credentials shall be held by persons authorised by the CEC and shall be surrendered upon the expiry or termination of that authorisation."],
    ["5.6.11", "Reporting Offensive Material. Any Member who receives offensive or unsolicited material, or who inadvertently accesses harmful content, in connection with TNR shall report it promptly to a Focal Person."],
  ]},
  { section: "5.7", article: "Article VII", title: "Financial Integrity", clauses: [
    ["5.7.1", "Stewardship. Members entrusted with TNR funds, property or resources shall hold and use them honestly, prudently and solely for the purposes of TNR, and shall maintain accurate records of all receipts and expenditure."],
    ["5.7.2", "Fraud. No Member shall commit fraud, which includes: (a) theft or misappropriation of TNR funds, property or resources; (b) obtaining any financial or other benefit for oneself or another by deception; (c) providing false or misleading information, or concealing material information, in any financial matter; (d) making, using or possessing any forged or falsified document, receipt or record; and (e) the unauthorised personal use of TNR property or resources."],
    ["5.7.3", "Bribery, Gifts and Improper Payments. No Member shall, directly or indirectly, offer, give, request or accept any bribe, facilitation payment or improper advantage in connection with TNR. Any gift, hospitality or benefit of more than nominal value offered to a Member by reason of that Member’s role in TNR shall be declared in writing to the CEC."],
    ["5.7.4", "Donations and Fundraising. All donations and contributions to TNR shall be received in the name of TNR, acknowledged by receipt, recorded by the Finance Secretary, and used only for the purpose for which they were given. No Member shall collect or hold TNR funds in a personal account or capacity except as authorised by the CEC."],
    ["5.7.5", "Prohibited Sources and Recipients. TNR shall not solicit or accept any funds or support from, or provide any funds or support to, any organisation or person proscribed or listed under the Anti-Terrorism Act, 1997, or any other law for the time being in force."],
    ["5.7.6", "Recovery. Where funds or property of TNR have been obtained or used in breach of this Article, TNR may, in addition to any disciplinary measure, take lawful steps to recover them."],
  ]},
  { section: "5.8", article: "Article VIII", title: "Violations", clauses: [
    ["5.8.1", "Violations. A violation of this Code includes any breach of Article II to Article VII and any of the following: (a) victimisation of any person, as defined in Clause 5.4.7; (b) knowingly making a false or malicious complaint, or giving false evidence; (c) interfering with, obstructing or attempting to improperly influence any proceeding under this Code, or any election conducted by the EC; (d) failing to comply with any interim measure or disciplinary measure imposed under this Code; (e) failing to report a matter as required by Clause 5.9.2; (f) exerting pressure contrary to Clause 5.11.16; and (g) breaching the confidentiality of proceedings under Clause 5.11.17."],
    ["5.8.2", "Serious Violations. The following shall constitute Serious Violations: (a) harassment or sexual harassment; (b) threats of violence or acts of violence; (c) any breach of Clause 5.5.2; (d) hate speech or incitement prohibited under Clause 5.3.3; (e) fraud, bribery, or misuse or misappropriation of TNR funds, property or resources under Article VII; (f) use of the name, platform or resources of TNR in breach of Clause 5.3.2(a); (g) victimisation, or pressure contrary to Clause 5.11.16; (h) any conduct that constitutes a criminal offence under applicable law; and (i) any further violation committed while a written warning remains in effect under Clause 5.12.4. The EGC may also determine any other violation to be a Serious Violation having regard to its gravity, intent and consequences."],
  ]},
  { section: "5.9", article: "Article IX", title: "Speaking Up and Reporting", clauses: [
    ["5.9.1", "Duty to Speak Up. Any person who has a concern that a breach of this Code has occurred, is occurring or may occur is encouraged to report it as soon as possible, even where that person does not have full knowledge of the facts."],
    ["5.9.2", "Mandatory Reporting. Every Office-bearer, every member of the ADC, the EGC and the EC, and every Member responsible for an activity who becomes aware of any concern relating to the safety of a Child or Vulnerable Person, sexual harassment or fraud shall report it to a Focal Person or to the Chairperson of the EGC within twenty-four (24) hours, or as soon as reasonably possible thereafter."],
    ["5.9.3", "Reporting Channels. A concern may be reported to any Focal Person, to the Chairperson or any member of the EGC or, where all members of the EGC are implicated in the concern, to the Chairperson of the ADC. No person shall be required to report to anyone implicated in the concern."],
    ["5.9.4", "Content of Report. A report should, as far as possible, state the nature of the concern, the date, time and place of the conduct, the persons involved, any supporting documents and any witnesses, and may be made using the form set out in Schedule B. A person receiving an oral report shall record it in that form."],
    ["5.9.5", "Immediate Protection. Where a report indicates that any person has been harmed or is at immediate risk, the person receiving the report shall first take all reasonable steps to secure that person’s safety, including by obtaining medical assistance or contacting the police, before completing any other step under this Code."],
    ["5.9.6", "Protection of Persons Who Speak Up. Every person who reports a concern or gives evidence in good faith shall be entitled to the protection of TNR and shall not be subjected to victimisation. No action shall be taken against a person who reports in good faith a concern which proves to be unfounded. A person who believes they are being victimised shall report it under this Article, and the EGC shall take immediate steps to address it."],
    ["5.9.7", "Focal Persons. The ADC shall designate at least two (2) Focal Persons, of whom, wherever practicable, one shall be a man and one a woman, to receive concerns, advise Members on the application of this Code, and refer matters to the EGC. A member of the EGC may serve as a Focal Person. The names and contact details of the Focal Persons shall be made known to all Members."],
  ]},
  { section: "5.10", article: "Article X", title: "Conflict of Interest in Proceedings", clauses: [
    ["5.10.1", "Grounds for Recusal. A member of the EGC, of a Review Committee, or of any other body acting under this Code shall recuse themselves from all proceedings and decisions in a matter where that member: (a) is the subject of the complaint, allegation or investigation; (b) is a Complainant or a witness in the matter; (c) is a Related Person of any party; (d) has a close personal, business, family, tribal or adversarial relationship with any party; or (e) has any other interest that would give rise to a reasonable apprehension of bias."],
    ["5.10.2", "Disclosure and Objection. Every member of the EGC shall disclose any circumstance under Clause 5.10.1 at the earliest opportunity. A party may object in writing to the participation of any member on those grounds. The objection shall be determined by the remaining members of the EGC or, where no member remains able to act, by the Chairperson of the ADC, and the reasons shall be recorded."],
    ["5.10.3", "Temporary Members. Where any member of the EGC is recused or unable to act, the ADC shall appoint a temporary member to consider that matter, so that the matter is heard by three (3) members. A temporary member shall satisfy the eligibility requirements of Clause 2.6.3 and shall not be subject to any ground under Clause 5.10.1. Any member of the ADC who is a party to the matter shall not take part in such appointment."],
    ["5.10.4", "Complaints against Members of the EGC. A complaint against a member of the EGC shall be lodged with the Chairperson of the ADC, who shall refer it to an ad hoc committee of three (3) persons appointed by the ADC. Such committee shall follow the procedure in Article XI and shall have all the powers of the EGC in respect of that complaint."],
    ["5.10.5", "Complaints against Members of the ADC. A complaint against a member of the ADC shall be determined by the EGC. Where the complaint is against the Chairperson of the ADC, the functions of the Chairperson of the ADC under this Code in respect of that matter shall be exercised in accordance with Clause 5.13.4."],
    ["5.10.6", "Removal of EGC Members. Any member of the EGC who is found, following due process under this Code, to have committed a Serious Violation, or who no longer meets the eligibility requirements of Clause 2.6.3, shall cease to hold office immediately. Any resulting vacancy shall be filled by the ADC under Clause 2.6.7."],
  ]},
  { section: "5.11", article: "Article XI", title: "Complaints and Procedure", clauses: [
    ["5.11.1", "Who May Complain. Any Member, Participant, Guest, Partner, parent or guardian of a Child, or other person affected by the conduct of a Member may lodge a complaint. A Focal Person shall refer to the EGC every concern reported under Article IX. The EGC may also initiate proceedings on its own motion where it has credible information of a possible violation."],
    ["5.11.2", "Form of Complaint. A complaint shall be made in writing, including by electronic mail or using the form in Schedule B, to the Chairperson of the EGC or a Focal Person. Where a complaint is made orally, the person receiving it shall record it in writing and, where practicable, the Complainant shall sign or affix a thumb impression to the record."],
    ["5.11.3", "Anonymous Complaints. The EGC may, at its discretion, consider an anonymous complaint where it is sufficiently specific and capable of verification. No disciplinary measure shall be imposed on the basis of uncorroborated anonymous information alone."],
    ["5.11.4", "Time Limits. A complaint shall be lodged within sixty (60) days of the conduct complained of or of the Complainant becoming aware of it. The EGC may accept a complaint after this period where there is good cause, but no complaint shall be accepted more than one (1) year after the conduct, save in the case of a Serious Violation."],
    ["5.11.5", "Acknowledgement and Preliminary Assessment. The EGC shall acknowledge receipt of a complaint within seven (7) days and shall, within fourteen (14) days of receipt, conduct a preliminary assessment to determine whether the complaint falls within this Code, discloses a possible violation, or requires referral under Article XIV. The EGC may dismiss a complaint that is outside its jurisdiction, frivolous, vexatious or discloses no violation, and shall communicate the reasons in writing to the Complainant."],
    ["5.11.6", "Informal Resolution. In matters not involving a Serious Violation, the EGC may, with the written consent of both parties, facilitate an informal resolution, including mediation or an apology. Any agreed resolution shall be recorded in writing and shall conclude the matter without a finding of violation. Either party may withdraw from informal resolution at any time, whereupon the matter shall proceed under this Article. Informal resolution shall not be used in any matter involving sexual harassment, a Child or a Vulnerable Person."],
    ["5.11.7", "Gender-Sensitive Handling. In any matter involving sexual harassment, or where the Complainant so requests, the Complainant may ask that a woman or a man, as the Complainant prefers, be present at all stages of the proceedings. Where no member of the EGC meets that request, the ADC shall appoint a suitable person to be present in an observer capacity, and that person shall be bound by Clause 5.11.17."],
    ["5.11.8", "Notice to the Respondent. Where a matter proceeds, the EGC shall give the Respondent written notice of the allegations, the substance of the evidence, and the identity of the Complainant and witnesses (save where the EGC determines, for recorded reasons, that disclosure would endanger any person), and shall allow the Respondent not less than ten (10) days to respond in writing."],
    ["5.11.9", "Hearing. The Respondent and the Complainant shall each be entitled to be heard in person, to present evidence and witnesses, and to be accompanied by one support person of their choice. A support person may not speak on a party’s behalf except with the permission of the EGC. Where a party is a Child, that party shall be accompanied by a parent or guardian. The EGC shall not require a Complainant in a matter of sexual harassment, or a Child, to be questioned in the presence of the Respondent."],
    ["5.11.10", "Failure to Participate. Where a Respondent fails, without reasonable excuse, to respond or to attend a hearing after due notice, the EGC may proceed to determine the matter on the evidence available to it."],
    ["5.11.11", "Investigative Powers. The EGC may interview any Member, request and examine documents, records, photographs and electronic communications, and take any other reasonable step necessary to establish the facts."],
    ["5.11.12", "Standard and Burden of Proof. The burden of establishing a violation shall rest on the allegation, and the EGC shall make its findings on the balance of probabilities."],
    ["5.11.13", "Interim Measures. Where a Serious Violation is alleged, or where there is a risk to any person or to the integrity of proceedings, the EGC may, by majority, suspend the Respondent from any office, activity or responsibility, or restrict contact between the parties, pending determination of the matter. An interim measure shall not constitute a finding of violation, shall be reviewed at least every thirty (30) days, and shall lapse upon the final decision of the EGC."],
    ["5.11.14", "Decision. The EGC shall determine the matter by majority and shall issue a written decision setting out its findings of fact, the provisions of this Code found to have been violated (if any), the disciplinary measure imposed (if any), the reasons, and the right of appeal. The decision shall be issued within forty-five (45) days of notice to the Respondent under Clause 5.11.8, which period the EGC may extend once by not more than thirty (30) days for reasons recorded in writing and communicated to the parties, and shall be communicated to both parties within seven (7) days of being made."],
    ["5.11.15", "Resignation and Withdrawal. The resignation of a Respondent shall not terminate proceedings, and the EGC may proceed to a finding, which shall be recorded and considered should the Respondent later seek readmission. The withdrawal of a complaint shall not terminate proceedings where the EGC considers that the matter involves a possible Serious Violation."],
    ["5.11.16", "Prohibition of Pressure and External Settlement. No person shall, directly or through any family member, tribal or community elder, or any other person, pressure, induce or threaten a Complainant or witness to withdraw a complaint, alter evidence or accept any settlement. Any settlement reached outside this Code, including any settlement requiring the Complainant to remain silent, shall not bind the EGC or terminate proceedings under this Code."],
    ["5.11.17", "Confidentiality of Proceedings. All parties, witnesses, support persons and observers shall keep confidential the details of proceedings under this Code, in accordance with Clause 2.6.11. The outcome of a matter may be communicated to such persons and bodies within TNR as is necessary to implement the decision."],
    ["5.11.18", "Records. The Chairperson of the EGC shall maintain a secure and confidential record of all reports, complaints, proceedings and decisions for not less than five (5) years from the final decision or, in matters involving a Child, until five (5) years after that Child attains the age of eighteen (18) years, whichever is later."],
  ]},
  { section: "5.12", article: "Article XII", title: "Disciplinary Measures", clauses: [
    ["5.12.1", "Measures. Where a violation of this Code is established, the EGC may impose one or more of the following measures: (a) verbal warning, recorded in writing; (b) written warning; (c) a requirement to issue a written apology; (d) restitution or repayment of TNR funds, property or resources; (e) suspension from specific activities or responsibilities, including any responsibility involving Children; (f) removal from any office held in TNR; (g) suspension of membership; and (h) expulsion from TNR."],
    ["5.12.2", "Determining the Measure. In determining the measure, the EGC shall have regard to the seriousness of the violation, the intent of the Respondent, the harm caused, the age and vulnerability of any person affected, any previous violations, any acknowledgement of wrongdoing or remedial action by the Respondent, and the need for consistency with previous decisions."],
    ["5.12.3", "Suspension, Removal and Expulsion. The measures in Clause 5.12.1(f), (g) and (h) may be imposed only where a majority of the EGC determines, on the evidence, that the Respondent has committed a Serious Violation or repeated violations. A suspension shall be for a specified period not exceeding twelve (12) months."],
    ["5.12.4", "Duration of Warnings. A written warning shall remain in effect for two (2) years from the date of the decision. A verbal warning shall be recorded and may be taken into account in any subsequent proceeding within one (1) year."],
    ["5.12.5", "Readmission. A person expelled from TNR shall not be eligible to apply for readmission for three (3) years from the date of expulsion, and may be readmitted thereafter only by resolution of the ADC on the recommendation of the EGC. A person expelled for a breach of Clause 5.5.2 shall not be readmitted."],
    ["5.12.6", "Guiding Principles. All decisions under this Code shall be guided by fairness, impartiality, proportionality and transparency, and shall be made in the best interests of TNR and of any Child or Vulnerable Person affected."],
    ["5.12.7", "Implementation. All Office-bearers and bodies of TNR shall give effect to decisions made under this Code, and failure to implement a decision without lawful justification shall constitute a violation of this Code. Where an Office-bearer is removed from office under Clause 5.12.1(f), the resulting vacancy shall be filled in accordance with Clause 2.12.20 or Clause 2.12.21, as the case may be."],
    ["5.12.8", "Guests and Partners. Where a Guest or Partner breaches this Code, the person responsible for the activity may require the Guest to leave immediately, and the EGC may, after giving the Guest or Partner an opportunity to respond, bar the Guest from future TNR activities, recommend to the CEC and the ADC the termination of any agreement with the Partner, or notify the Guest’s or Partner’s organisation in writing."],
  ]},
  { section: "5.13", article: "Article XIII", title: "Appeals", clauses: [
    ["5.13.1", "Right of Appeal. A Respondent, or a Complainant whose complaint has been dismissed, may appeal against a decision of the EGC by written notice to the Chairperson of the ADC within fourteen (14) days of receiving the decision, stating the grounds of appeal."],
    ["5.13.2", "Grounds. An appeal may be made on one or more of the following grounds: (a) the EGC failed to follow the procedure prescribed by this Code; (b) new evidence has become available that was not reasonably available during the original proceedings; (c) the finding is not supported by the evidence; or (d) the disciplinary measure is disproportionate."],
    ["5.13.3", "Review Committee. Within fourteen (14) days of receiving an appeal, the Chairperson of the ADC shall form a Review Committee of three (3) persons of the Chairperson’s choice, being persons of recognised integrity and impartiality. No person shall be appointed to a Review Committee who: (a) was a member of the EGC that decided the matter; (b) is a party to, or a witness in, the matter; or (c) is subject to any ground of recusal under Clause 5.10.1. Clause 5.11.7 shall apply to proceedings before a Review Committee."],
    ["5.13.4", "Conflict of the Chairperson of the ADC. Where the Chairperson of the ADC is a party to the matter or is subject to any ground of recusal under Clause 5.10.1, the ADC, excluding the Chairperson, shall designate another member of the ADC to exercise the functions of the Chairperson under this Article."],
    ["5.13.5", "Scope of Review. The Review Committee shall take into consideration the findings and record of the EGC, and may investigate the matter further, including by receiving new evidence and hearing the parties. Each party shall be given an opportunity to respond to any new evidence before a decision is made."],
    ["5.13.6", "Outcomes. The Review Committee may: (a) uphold the decision of the EGC; (b) vary the disciplinary measure; (c) set aside the decision; or (d) remit the matter to the EGC for reconsideration with directions."],
    ["5.13.7", "Decision. The Review Committee shall decide by majority and issue a written decision with reasons within forty-five (45) days of its formation."],
    ["5.13.8", "Effect Pending Appeal. The decision of the EGC shall remain in effect pending the appeal, unless the Review Committee orders otherwise."],
    ["5.13.9", "Finality. The decision of the Review Committee shall be final and binding within TNR. No matter shall be the subject of more than one appeal, save that a decision made by the EGC upon remittal under Clause 5.13.6(d) may be appealed once on the ground in Clause 5.13.2(a) only."],
  ]},
  { section: "5.14", article: "Article XIV", title: "Relationship with the Law", clauses: [
    ["5.14.1", "Referral to Authorities. The EGC may refer matters and disclose information to competent authorities in accordance with Clause 2.6.12. In any matter involving a suspected criminal offence against a Child, the EGC shall consider referral as a matter of priority, having regard to the best interests of the Child."],
    ["5.14.2", "Independent Proceedings. Proceedings under this Code are internal and disciplinary in nature, and are independent of and without prejudice to any civil or criminal proceedings."],
    ["5.14.3", "Stay of Proceedings. Where the same conduct is the subject of criminal proceedings, the EGC may stay its proceedings pending their outcome, and may impose interim measures under Clause 5.11.13 during that period."],
    ["5.14.4", "Right to Approach Authorities. Nothing in this Code shall prevent any person from reporting any matter to, or seeking a remedy from, any competent authority, ombudsperson or court."],
  ]},
  { section: "5.15", article: "Article XV", title: "Implementation, Review and Interpretation", clauses: [
    ["5.15.1", "Orientation. Every new Member shall be oriented on this Code within thirty (30) days of registration. Every Member assigned responsibility for activities involving Children shall receive orientation on Article V before assuming that responsibility."],
    ["5.15.2", "Communication. This Code shall be made available to all Members, and a summary of the standards expected, together with the contact details of the Focal Persons, shall be displayed or made available at TNR activities in a form accessible to Participants, parents and guardians."],
    ["5.15.3", "Annual Self-Assessment. The EGC shall, in consultation with the Focal Persons, conduct an annual assessment of compliance with this Code and include its findings and recommendations in its annual report under Clause 2.6.14."],
    ["5.15.4", "Amendment and Review. This Code may be amended in accordance with Clause 2.17.5 and shall be reviewed by the ADC at least once every year, taking into account the annual report of the EGC. No amendment shall apply to any matter pending before the EGC or a Review Committee at the date of the amendment."],
    ["5.15.5", "Interpretation. This Code shall be interpreted in accordance with Clause 2.1.3. Any question of interpretation arising in a pending matter shall be determined by the EGC, subject to appeal; any other question of interpretation shall be determined by the ADC."],
  ]},
];

// Article III — General Standards of Conduct, as [heading, text].
export const CONDUCT_STANDARDS = [
  ["Respect and Dignity", "All Members shall treat one another, Participants, Guests and members of the public with dignity, courtesy and respect. Harassment, sexual harassment, bullying, discrimination, intimidation, threats, defamation and personal attacks, as defined in Article IV where applicable, are prohibited."],
  ["Non-Partisanship", "Members are free to maintain personal political views and affiliations; however: (a) the name, logo, platform, resources, events or activities of TNR shall not be used to promote, campaign for, endorse or oppose any religious organisation, social forum, political party, politician or candidate for public office; (b) no Member shall state or imply that a personal political view or affiliation is held or endorsed by TNR; and (c) an Office-bearer who becomes a candidate for public office, or who assumes office in a political party, shall notify the ADC in writing within seven (7) days and shall step aside from their TNR office for the duration of any election campaign in which they are a candidate, during which temporary responsibility for that office may be assigned in the manner provided in Clause 2.12.20 or Clause 2.12.21, as the case may be."],
  ["Prohibition of Sectarianism, Discrimination and Hate Speech", "Members shall uphold mutual respect and non-discrimination. Any form of tribal, ethnic, regional, sectarian, religious, gender-based or personal hatred, discrimination, incitement or divisive conduct, whether in speech, writing, images or online content, is strictly prohibited."],
  ["Responsible Conduct and Representation", "Members representing TNR in meetings, events, public forums, media engagements or on social media shall conduct themselves responsibly and consistently with the values and reputation of TNR. No Member shall make any public statement on behalf of TNR unless authorised to do so by the President or the CEC."],
  ["Constructive Dialogue", "Members shall address disagreements through respectful discussion, reasoned argument and constructive criticism. Differences of opinion shall not be used to create hostility, division or personal conflict within TNR."],
  ["Protection of Good-Faith Expression", "The expression of opinion, the criticism of decisions or policies of TNR, and the reporting of suspected wrongdoing, when made in good faith, in a respectful manner and through appropriate channels, shall not constitute a violation of this Code."],
  ["Compliance with the Law", "All activities of TNR shall be conducted in strict compliance with the law. All dealings with Partners, suppliers, public authorities and other stakeholders shall be fair, honest and in accordance with any agreement entered into and with applicable laws and regulations."],
  ["Personal Conflicts of Interest", "A Member who has a personal, financial, family or other interest in any matter under consideration by any body of TNR shall disclose that interest to that body and shall not participate in any decision on that matter."],
  ["Intoxicants and Weapons", "No Member or Guest shall possess, consume, supply or be under the influence of any narcotic, intoxicant or illegal substance, or carry any weapon, at or in connection with any TNR activity."],
];

// Clause 5.1.4.
export const CONDUCT_APPLICABILITY =
  "This Code shall apply equally to all Members of TNR, including Volunteers, Office-bearers, founding members, core leadership and members of the ADC, the EGC and the EC, and to any person acting on behalf of TNR. Guests and Partners shall be bound by Clauses 5.5.5 and 5.5.6, and shall be subject to the measures in Clause 5.12.8.";

// Article X — Conflict of Interest in Proceedings.
export const CONFLICT_OF_INTEREST = [
  "Grounds for Recusal. A member of the EGC, of a Review Committee, or of any other body acting under this Code shall recuse themselves from all proceedings and decisions in a matter where that member: (a) is the subject of the complaint, allegation or investigation; (b) is a Complainant or a witness in the matter; (c) is a Related Person of any party; (d) has a close personal, business, family, tribal or adversarial relationship with any party; or (e) has any other interest that would give rise to a reasonable apprehension of bias.",
  "Disclosure and Objection. Every member of the EGC shall disclose any circumstance under Clause 5.10.1 at the earliest opportunity. A party may object in writing to the participation of any member on those grounds. The objection shall be determined by the remaining members of the EGC or, where no member remains able to act, by the Chairperson of the ADC, and the reasons shall be recorded.",
  "Temporary Members. Where any member of the EGC is recused or unable to act, the ADC shall appoint a temporary member to consider that matter, so that the matter is heard by three (3) members. A temporary member shall satisfy the eligibility requirements of Clause 2.6.3 and shall not be subject to any ground under Clause 5.10.1. Any member of the ADC who is a party to the matter shall not take part in such appointment.",
  "Complaints against Members of the EGC. A complaint against a member of the EGC shall be lodged with the Chairperson of the ADC, who shall refer it to an ad hoc committee of three (3) persons appointed by the ADC. Such committee shall follow the procedure in Article XI and shall have all the powers of the EGC in respect of that complaint.",
  "Complaints against Members of the ADC. A complaint against a member of the ADC shall be determined by the EGC. Where the complaint is against the Chairperson of the ADC, the functions of the Chairperson of the ADC under this Code in respect of that matter shall be exercised in accordance with Clause 5.13.4.",
  "Removal of EGC Members. Any member of the EGC who is found, following due process under this Code, to have committed a Serious Violation, or who no longer meets the eligibility requirements of Clause 2.6.3, shall cease to hold office immediately. Any resulting vacancy shall be filled by the ADC under Clause 2.6.7.",
];

// Clause 5.12.1 — measures the EGC may impose.
export const DISCIPLINARY_MEASURES = [
  "Verbal warning, recorded in writing",
  "Written warning",
  "A requirement to issue a written apology",
  "Restitution or repayment of TNR funds, property or resources",
  "Suspension from specific activities or responsibilities, including any responsibility involving Children",
  "Removal from any office held in TNR",
  "Suspension of membership",
  "Expulsion from TNR",
];

// Clauses 5.12.3 and 5.12.6.
export const DISCIPLINARY_NOTES = [
  "The measures in Clause 5.12.1(f), (g) and (h) may be imposed only where a majority of the EGC determines, on the evidence, that the Respondent has committed a Serious Violation or repeated violations. A suspension shall be for a specified period not exceeding twelve (12) months.",
  "All decisions under this Code shall be guided by fairness, impartiality, proportionality and transparency, and shall be made in the best interests of TNR and of any Child or Vulnerable Person affected.",
];

// ── ELECTION AND APPOINTMENT PROCEDURES (Handbook, Chapter 6) — verbatim, extracted by script ──
export const ELECTORAL_PROCEDURES = [
  { section: "6.1", article: "Section 6.1", title: "General Provisions", clauses: [
    ["6.1.1", "Application. This Chapter prescribes the procedures for general elections, by-elections and the selection of Appointed Office-bearers, and shall be read with Article VII and Article XII of the Constitution."],
    ["6.1.2", "Oversight. The ADC shall supervise and safeguard the fairness, transparency and integrity of all electoral and selection processes, without interfering in the conduct of any election by the EC."],
    ["6.1.3", "Electoral Roll. The EC shall publish a provisional electoral roll of Members in good standing, based on the register maintained by the General Secretary, not less than fourteen (14) days before polling. Any Member may object to the roll within three (3) days of its publication, and the EC shall decide all objections and publish the final roll before polling. Only Members on the final roll may vote."],
  ]},
  { section: "6.2", article: "Section 6.2", title: "Election Schedule", clauses: [
    ["6.2.1", "Announcement. The EC shall announce the election schedule: (a) within fourteen (14) days of receiving a recommendation of the ADC under Clause 2.12.10(b); (b) not later than sixty (60) days before the expiry of a renewed term of the CEC; and (c) for a by-election, within fourteen (14) days of receiving notice of a vacancy under Clause 6.13.1."],
    ["6.2.2", "Contents. The election schedule shall specify the positions to be filled, the nomination and Expression of Interest (EOI) procedures, the assessment criteria, and the dates of scrutiny, shortlisting, campaigning, polling, counting and declaration of results."],
    ["6.2.3", "Completion. Polling shall be completed within sixty (60) days of the announcement of the schedule, unless the ADC, on the request of the EC, extends that period for reasons recorded in writing."],
  ]},
  { section: "6.3", article: "Section 6.3", title: "Nomination Process", clauses: [
    ["6.3.1", "Nominations. Eligible Members may nominate themselves or be nominated by another eligible Member, subject to the nominee’s written consent. All nominations and EOIs shall be submitted within the prescribed timeframe and in the prescribed format."],
    ["6.3.2", "Verification. The EC shall verify all nominations and publish the list of eligible candidates."],
    ["6.3.3", "Withdrawal. A candidate may withdraw a nomination before the deadline specified by the EC."],
  ]},
  { section: "6.4", article: "Section 6.4", title: "Candidate Eligibility", clauses: [
    ["6.4.1", "Eligibility Requirements. Every candidate shall satisfy the eligibility criteria prescribed in Chapter 4, shall be a Member in good standing, and shall not be disqualified by Clause 2.12.13."],
    ["6.4.2", "Disqualification. A candidate shall not be subject to suspension, disciplinary measures in effect, or any pending proceeding under the Code of Conduct at the time of nomination. No member of the ADC, the EGC or the EC shall be a candidate."],
    ["6.4.3", "Positions Designated by Sex. Nominations for any position designated for a woman or for a man shall be accepted only from persons of that sex, in accordance with Clause 2.12.3."],
    ["6.4.4", "Acceptance of Governing Documents. The submission of a nomination shall constitute acceptance of the Constitution, the Code of Conduct and all governing documents of TNR."],
  ]},
  { section: "6.5", article: "Section 6.5", title: "Candidate Assessment and Shortlisting", clauses: [
    ["6.5.1", "Assessment Panel. All EOIs and nominations for elected positions shall be assessed by an Assessment Panel consisting of all the members of the EC and such members of the ADC as choose to attend. The presence of the members of the EC is mandatory, and the Assessment Panel shall not proceed unless every member of the EC who is not recused is present, being not fewer than three (3). The attendance of members of the ADC is optional."],
    ["6.5.2", "Equal Scoring Rights. Every member of the Assessment Panel who is present shall have an equal right to score each candidate, irrespective of whether that member belongs to the EC or the ADC."],
    ["6.5.3", "Recusal. No member of the EC or the ADC who is a Related Person of a candidate, or who is subject to any other ground of recusal under Clause 5.10.1, shall take part in the assessment of the position for which that candidate stands."],
    ["6.5.4", "Assessment Criteria. Each candidate shall be assessed against the eligibility criteria, leadership competencies and experience required under Chapter 4, using the assessment criteria published with the election schedule."],
    ["6.5.5", "Interviews. The Assessment Panel may invite candidates to an interview or presentation for the purpose of verifying the information in their EOIs and assessing their ability to perform the duties of the office."],
    ["6.5.6", "Aggregate Score and Ranking. Each member of the Assessment Panel present shall score each candidate independently out of one hundred (100). The aggregate score of a candidate shall be the average of the scores awarded by all members present, and candidates shall be ranked for each position according to their aggregate scores. The two (2) highest-ranked candidates for each position shall ordinarily form the final list for that position."],
    ["6.5.7", "Moderation Discussion. Where any member of the Assessment Panel considers that the scores awarded to a candidate are materially inconsistent, the Assessment Panel shall discuss those scores before the list is finalised. Any member may, for reasons recorded in writing, revise that member’s own score, but no member shall be required to do so."],
    ["6.5.8", "Application of Regional Preference. The preference in Clause 2.12.2 may be applied only as between eligible candidates whose aggregate scores differ by not more than five (5) points, and shall not be applied in favour of any candidate who does not satisfy the eligibility criteria in Chapter 4."],
    ["6.5.9", "Review by the ADC. Where the scores are considered inconsistent, or the suitability of any candidate on the final list is in doubt, the ADC may, within seven (7) days of the list being finalised, convene a meeting of the full ADC, subject to Clause 2.5.7, to review the suitability of the candidates on the final list. The members of the EC may attend that meeting to explain the assessment but shall not vote. The ADC may, by resolution with reasons recorded in writing: (a) confirm the final list; (b) exclude any candidate found not to satisfy the eligibility criteria in Chapter 4, or to be otherwise unsuitable on grounds specified in the resolution, and replace that candidate with the next highest-ranked eligible candidate for that position; or (c) direct the Assessment Panel to re-assess the candidates for any position."],
    ["6.5.10", "Final List. The EC shall publish the final list of candidates, and shall, on the written request of any candidate not included, provide the reasons for that decision."],
    ["6.5.11", "Unopposed Candidates. Where only one (1) eligible candidate remains for a position, the EC shall declare that candidate elected unopposed."],
    ["6.5.12", "Score Records. All score sheets shall be signed by the members of the Assessment Panel who awarded them and shall be retained by the EC for not less than two (2) years, together with the record of any moderation discussion and any resolution of the ADC under Clause 6.5.9."],
    ["6.5.13", "Standard of Conduct. In performing their functions under this Section, the members of the Assessment Panel and of the ADC shall act fairly, impartially and in good faith, and shall be guided solely by merit, competence, integrity and the best interests of TNR."],
  ]},
  { section: "6.6", article: "Section 6.6", title: "Campaign Rules", clauses: [
    ["6.6.1", "Conduct. Candidates shall conduct themselves respectfully and in accordance with the Code of Conduct. Campaigning shall focus on ideas, qualifications, vision and proposed contributions to TNR."],
    ["6.6.2", "Use of Resources. The resources, funds, official communication channels and authority of TNR shall not be used to advantage or disadvantage any candidate."],
    ["6.6.3", "Enforcement. The EC may issue warnings or take other appropriate action, including disqualification of a candidate for serious or repeated violations, against any breach of the campaign rules."],
  ]},
  { section: "6.7", article: "Section 6.7", title: "Voting Procedures", clauses: [
    ["6.7.1", "Method. Voting may be conducted physically, electronically or through any other secure method determined by the EC and notified in the election schedule."],
    ["6.7.2", "Entitlement. Each Member on the final electoral roll shall be entitled to one (1) vote for each position being contested."],
    ["6.7.3", "Secret Ballot. Voting shall be conducted by secret ballot wherever reasonably practicable, and the EC shall ensure that voting is fair, accessible, transparent and verifiable."],
    ["6.7.4", "Result. The candidate receiving the highest number of valid votes for a position shall be declared elected. In the event of a tie, a run-off election between the tied candidates shall be conducted."],
  ]},
  { section: "6.8", article: "Section 6.8", title: "Counting and Verification", clauses: [
    ["6.8.1", "Counting. All ballots and votes shall be counted and verified by the EC. Each candidate may nominate one (1) observer to witness the counting where practicable."],
    ["6.8.2", "Records. The EC shall maintain records of votes, results and verification procedures for not less than two (2) years."],
    ["6.8.3", "Irregularities. Where the EC finds an irregularity capable of materially affecting the outcome, it may order a recount or a re-poll, and shall report the matter to the ADC."],
  ]},
  { section: "6.9", article: "Section 6.9", title: "Election Complaints and Appeals", clauses: [
    ["6.9.1", "Complaints. Any candidate or Member may lodge a written complaint concerning an electoral procedure with the EC within three (3) days of the act complained of or of the declaration of results, whichever is later."],
    ["6.9.2", "Determination by the EC. The EC shall decide the complaint within seven (7) days and may dismiss it, order corrective action, a recount or a re-poll."],
    ["6.9.3", "Appeal to the ADC. Subject to Clause 6.9.4, a party dissatisfied with the decision of the EC may appeal to the ADC within seven (7) days. The ADC shall decide the appeal within fourteen (14) days and may affirm, modify or set aside the decision of the EC. The decision of the ADC shall be final."],
    ["6.9.4", "Assessment Decisions. No complaint or appeal shall lie against the merits of the scores awarded by the Assessment Panel or of a resolution of the ADC under Clause 6.5.9. A complaint alleging procedural irregularity in the assessment shall be determined by the EC, whose decision shall be final."],
    ["6.9.5", "Misconduct. Complaints relating to misconduct or violations of the Code of Conduct in connection with an election shall be referred to the EGC."],
    ["6.9.6", "Effect. A pending complaint or appeal shall not prevent the declared candidates from assuming office, unless the EC or the ADC orders otherwise."],
  ]},
  { section: "6.10", article: "Section 6.10", title: "Declaration of Results", clauses: [
    ["6.10.1", "Declaration. The EC shall formally announce the results following verification, identifying the elected candidates, the positions to which they have been elected, and the votes received by each candidate."],
    ["6.10.2", "Assumption of Office. Newly elected Office-bearers shall assume office on the date specified in the election schedule, upon taking the Oath of Office under Clause 2.12.7, and any probationary period under Clause 2.12.14 shall commence on that date."],
  ]},
  { section: "6.11", article: "Section 6.11", title: "Selection of Appointed Office-bearers", clauses: [
    ["6.11.1", "Application. This Section applies to every appointment made by an Appointing Authority under Clause 2.12.5."],
    ["6.11.2", "Selection Panel. Each Selection Panel shall consist of not less than three (3) and not more than five (5) members, including its chair, as follows: (a) for Appointed Office-bearers of the CEC and for UC Leads, the President as chair, together with Elected Office-bearers of the CEC designated by the CEC; (b) for the other members of a UCC, the UC Lead as chair, together with members of the CEC designated by the CEC; (c) for VC Leads, the UC Lead as chair, together with members of the UCC designated by the UCC; and (d) for the other members of a VGC, the VC Lead as chair, together with members of the UCC designated by the UCC."],
    ["6.11.3", "Recusal. No person shall serve on a Selection Panel in respect of a position for which that person, or a Related Person, is an applicant, or where any other ground of recusal under Clause 5.10.1 applies. The designating body shall replace any member so recused."],
    ["6.11.4", "Call for Expressions of Interest. The Appointing Authority shall publish a call for EOIs specifying the position, its responsibilities, the eligibility criteria (including whether the position is open to women only under Clause 2.12.8) and a deadline of not less than seven (7) days."],
    ["6.11.5", "Shortlisting and Interview. The Selection Panel shall shortlist eligible applicants against the criteria in Chapter 4 and shall interview each shortlisted applicant."],
    ["6.11.6", "Weighted Scoring. Each member of the Selection Panel shall score each interviewed applicant out of one hundred (100) against the published criteria. The final score of each applicant shall be calculated as follows: (a) the score awarded by the chair shall carry a weight of forty per cent (40%); and (b) the scores awarded by the other members shall together carry a weight of sixty per cent (60%), divided equally among them (being thirty per cent (30%) each for two (2) members, twenty per cent (20%) each for three (3) members, and fifteen per cent (15%) each for four (4) members)."],
    ["6.11.7", "Selection. The applicant with the highest final score shall be appointed, provided that the applicant attains a final score of not less than fifty (50). Where no applicant attains that score, the position shall be re-advertised. In the event of a tie, the chair shall have a casting vote."],
    ["6.11.8", "Records. Score sheets shall be signed by each member of the Selection Panel, retained for not less than two (2) years, and made available to the ADC on request for the purposes of Clause 2.12.6."],
    ["6.11.9", "Timelines. The CEC shall complete the selection of its Appointed Office-bearers within thirty (30) days, and of the UC Leads within sixty (60) days, of assuming office. The other members of a UCC, the VC Leads and the other members of a VGC shall each be selected within thirty (30) days of the appointment of the relevant UC Lead or VC Lead."],
    ["6.11.10", "Appointment. Every appointment shall be notified by a letter of appointment. The appointee shall take the Oath of Office under Clause 2.12.7 before assuming office, and any probationary period under Clause 2.12.14 shall commence on the date of assumption of office."],
  ]},
  { section: "6.12", article: "Section 6.12", title: "Probation, Performance Review and Removal Procedure", clauses: [
    ["6.12.1", "Performance Expectations. On assuming office, every Office-bearer shall be informed in writing of the responsibilities of the office as prescribed in Chapter 4 and as assigned by the relevant Executive Body."],
    ["6.12.2", "Probation Review. At the end of the probationary period, the Review Authority shall record in writing whether the Office-bearer is confirmed in office. Where the Review Authority proposes removal, it shall proceed under Clause 6.12.4."],
    ["6.12.3", "Notice to Remedy. Before proceeding on the ground in Clause 2.12.15(b), the Review Authority shall give the Office-bearer written notice specifying the failures and allowing not less than fourteen (14) days to remedy them."],
    ["6.12.4", "Notice to Show Cause. Before removing an Office-bearer, the Review Authority shall give written notice of the ground and the supporting facts, including any attendance record under Clause 2.11.7, and shall allow the Office-bearer not less than seven (7) days to respond in writing or in person."],
    ["6.12.5", "Decision. The Review Authority shall decide the matter within fourteen (14) days of the response, or of the expiry of the time to respond, and shall communicate its decision in writing with reasons, together with any right of appeal under Clause 2.12.17."],
  ]},
  { section: "6.13", article: "Section 6.13", title: "Filling Vacancies and By-Elections", clauses: [
    ["6.13.1", "Notice of Vacancy. The ADC shall notify the EC in writing of any vacancy in an elected office within seven (7) days of the vacancy arising."],
    ["6.13.2", "Conduct of By-Elections. A by-election shall be conducted in accordance with this Chapter, with such reasonable reduction of timelines as the EC may specify in the schedule."],
    ["6.13.3", "Interim Arrangements. Every temporary assignment of responsibility under Clause 2.12.20 or Clause 2.12.21 shall be made in writing, specifying its scope and duration, and shall lapse upon the assumption of office by the person elected or appointed to fill the vacancy."],
    ["6.13.4", "Appointed Offices. A vacancy in an appointed office shall be filled in accordance with Section 6.11."],
  ]},
  { section: "6.14", article: "Section 6.14", title: "Transitional Arrangements", clauses: [
    ["6.14.1", "Establishment Phase. During the initial establishment phase of TNR, the ADC may implement temporary arrangements necessary to establish leadership structures, electoral mechanisms, committees and governance processes, including the first appointment of the members of the EC."],
    ["6.14.2", "Limitation. Transitional measures shall be limited to what is reasonably necessary for the effective establishment and continuity of TNR."],
    ["6.14.3", "Regular Cycle. Upon completion of the first regular electoral cycle, all elections and appointments shall be conducted in accordance with this Chapter."],
  ]},
  { section: "6.15", article: "Section 6.15", title: "Interpretation and Relationship with Other Documents", clauses: [
    ["6.15.1", "Relationship. This Chapter shall be read together with the Constitution, the Eligibility Criteria in Chapter 4 and the Code of Conduct. In the event of any inconsistency, the Constitution shall prevail."],
    ["6.15.2", "Guidelines. The EC may issue written guidelines for the conduct of elections, and the CEC may issue written guidelines for selection processes, provided that such guidelines are consistent with this Handbook."],
  ]},
];

/** Text of one clause of the Constitution, Code or Chapter 6, e.g. clause('2.11.3'). */
export const clause = (num) => {
  for (const set of [CONSTITUTION, CODE_OF_CONDUCT, ELECTORAL_PROCEDURES])
    for (const a of set) { const c = a.clauses.find(([n]) => n === num); if (c) return c[1]; }
  return '';
};
/** The same clause without its heading ("Quorum. The quorum …" → "The quorum …"). */
export const clauseBody = (num) => { const t = clause(num); const i = t.indexOf('. '); return i > 0 ? t.slice(i + 2) : t; };
