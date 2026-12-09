/* "Complete your profile" — the step between signing in and the dashboard.
 *
 * WHY IT EXISTS. After the December 2026 rebuild, member records were restored
 * from email with only a name, home area, mobile and current position. Gender,
 * date of birth, education, profession, institution and current address were
 * not recoverable, and the directory, statistics, membership card and
 * university portal all depend on them. A member who signs in with any of
 * these missing is asked for them once, then goes on to the dashboard.
 *
 * It applies to any member with a gap, not only restored ones, so a member
 * approved from a restored application is asked too.
 *
 * Shared by the page, the API and /api/member/me so "what is missing" has one
 * definition. Pure: no imports from server-only modules.
 */
import { GENDERS, GENDER_SELF_DESCRIBE, EDUCATION_LEVELS, POSITIONS, PROFESSIONS } from './options';
import { needsOrganisation, organisationOptional, ageFrom, MIN_AGE, MAX_AGE } from './validateApplication';

/** sessionStorage key: "Do this later" lasts for the current browser session. */
export const LATER_KEY = 'tnr_profile_later';

const blank = (v) => v === null || v === undefined || String(v).trim() === '';

/* Fields that are set once at registration and afterwards change only through
 * the committee. Here they may be FILLED when empty, never overwritten. */
export const FILL_ONCE = ['gender', 'gender_self_described', 'date_of_birth', 'education_level', 'current_position'];

/* Fields a member may always change themselves (same list the profile page uses). */
export const ALWAYS_EDITABLE = [
  'profession', 'profession_other', 'organization_name',
  'current_country', 'current_country_code', 'current_state_province', 'current_state_code', 'current_city',
];

export const ONBOARDING_LABELS = {
  gender: 'Gender',
  gender_self_described: 'Your gender',
  date_of_birth: 'Date of birth',
  education_level: 'Highest level of education',
  current_position: 'Current position',
  position_other: 'Your position',
  organization_name: 'Institution / organisation',
  profession: 'Profession / field',
  profession_other: 'Your profession',
  current_country: 'Country',
  current_state_province: 'State / Province',
  current_city: 'City',
};

/** Which required details this member record still lacks. */
export function missingOnboarding(m) {
  if (!m) return [];
  const out = [];
  if (blank(m.gender)) out.push('gender');
  if (blank(m.date_of_birth)) out.push('date_of_birth');
  if (blank(m.education_level)) out.push('education_level');
  if (blank(m.current_position)) out.push('current_position');
  if (blank(m.profession)) out.push('profession');
  if (needsOrganisation(m.current_position) && !organisationOptional(m.current_position) && blank(m.organization_name))
    out.push('organization_name');
  if (blank(m.current_country)) out.push('current_country');
  if (blank(m.current_city)) out.push('current_city');
  return out;
}

/** Validate the submitted form against the member's current record.
 *  Returns { errors, patch } — patch holds only what may be written. */
export function validateOnboarding(input, member) {
  const b = input && typeof input === 'object' ? input : {};
  const str = (k) => String(b[k] ?? '').trim();
  const errors = {};
  const patch = {};
  const has = (k) => !blank(member?.[k]);
  const cap = (s, n) => s.slice(0, n);

  // ── Set-once fields: accepted only where the record is empty ──
  if (!has('gender')) {
    const g = str('gender');
    if (!g) errors.gender = 'Select your gender.';
    else if (!GENDERS.includes(g)) errors.gender = 'Choose one of the listed options.';
    else {
      patch.gender = g;
      if (g === GENDER_SELF_DESCRIBE) {
        const own = cap(str('gender_self_described'), 60);
        if (!own) errors.gender_self_described = 'Please describe your gender.';
        else patch.gender_self_described = own;
      }
    }
  }

  if (!has('date_of_birth')) {
    const dob = str('date_of_birth');
    const age = dob ? ageFrom(dob) : null;
    if (!dob) errors.date_of_birth = 'Enter your date of birth.';
    else if (age === null || Number.isNaN(age)) errors.date_of_birth = 'Enter a valid date of birth.';
    else if (age < MIN_AGE || age > MAX_AGE)
      errors.date_of_birth = `TNR membership is for ages ${MIN_AGE}–${MAX_AGE}. Contact the committee if this is wrong.`;
    else patch.date_of_birth = dob;
  }

  if (!has('education_level')) {
    const e = str('education_level');
    if (!e) errors.education_level = 'Select your highest level of education.';
    else if (!EDUCATION_LEVELS.includes(e)) errors.education_level = 'Choose one of the listed options.';
    else patch.education_level = e;
  }

  let position = member?.current_position || '';
  if (!has('current_position')) {
    const p = str('current_position');
    if (!p) errors.current_position = 'Select your current position.';
    else if (!POSITIONS.includes(p)) errors.current_position = 'Choose one of the listed options.';
    else if (p === 'Other') {
      const own = cap(str('position_other'), 80);
      if (!own) errors.position_other = 'Please type your current position.';
      else { patch.current_position = own; position = own; }
    } else { patch.current_position = p; position = p; }
  }

  // ── Always-editable fields ──
  const prof = str('profession');
  if (!prof) errors.profession = 'Select your profession or field.';
  else if (!PROFESSIONS.includes(prof)) errors.profession = 'Choose a profession from the list, or pick Other.';
  else {
    patch.profession = prof;
    if (prof === 'Other') {
      const own = cap(str('profession_other'), 80);
      if (!own) errors.profession_other = 'Please enter your profession.';
      else { patch.profession_other = own; patch.field_of_study = own; }
    } else { patch.profession_other = null; patch.field_of_study = prof; }
  }

  if (needsOrganisation(position)) {
    const org = cap(str('organization_name'), 160);
    if (!org && !organisationOptional(position)) errors.organization_name = 'This is required.';
    else patch.organization_name = org || null;
  }

  const country = cap(str('current_country'), 80);
  const city = cap(str('current_city'), 80);
  const state = cap(str('current_state_province'), 80);
  if (!country) errors.current_country = 'Select your country.';
  if (country && !state) errors.current_state_province = 'Select your state or province.';
  if (!city) errors.current_city = 'Enter your city.';
  if (country && state && city) {
    patch.current_country = country;
    patch.current_country_code = cap(str('current_country_code'), 8) || null;
    patch.current_state_province = state;
    patch.current_state_code = cap(str('current_state_code'), 16) || null;
    patch.current_city = city;
  }

  return { errors, patch };
}
