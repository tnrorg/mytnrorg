'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  User, Users, Crown, GraduationCap, Globe, School, Check, ArrowLeft, ArrowRight, Camera,
  ShieldCheck, Eye, EyeOff, Clock, Lock, Pencil, AlertCircle, MessageCircle, RotateCcw, Info,
} from 'lucide-react';
import SiteNav from '@/components/site/SiteNav';
import SiteFooter from '@/components/site/SiteFooter';
import {
  GENDERS, EDUCATION_LEVELS, POSITIONS, PROFESSIONS, CONTRIBUTION_AREAS,
  LEADERSHIP_OPTIONS, DECLARATION_TEXT, DECLARATION_VERSION, photoOptionalFor,
  GENDER_SELF_DESCRIBE, displayGender,
  HEARD_ABOUT, needsReferrer, needsHeardDetail,
  WHY_JOIN_OPTIONS, YOUTH_ISSUE_OPTIONS, whatsappGroupFor,
} from '@/lib/membership/options';
import {
  validateApplication, STEPS, stepErrors, isStepComplete, ageFrom,
  MIN_AGE, MAX_AGE, organisationLabel, needsOrganisation, organisationOptional,
  suggestsUniversity, fieldsInStep,
} from '@/lib/membership/validateApplication';
import { PK_UNIVERSITY_OPTIONS } from '@/lib/edu/pakistanUniversities';
import AddressSelect from '@/components/membership/AddressSelect';
import PhoneInput from '@/components/membership/PhoneInput';
import Avatar from '@/components/ui/Avatar';
import { ROLES, roleLabel as ROLE_LABEL } from '@/lib/membership/roles';
import { useApplicationDraft } from '@/components/membership/useApplicationDraft';
import { ProgressCompact, ProgressHorizontal, ProgressSidebar } from '@/components/membership/apply/ApplyProgress';
import {
  C, Field, Input, Textarea, Select, Combo, Chip, Section, Grid, ring, useFieldIds,
} from '@/components/membership/apply/formUi';

/* ── TNR membership application ──────────────────────────────────────────────
 *
 * Seven steps, unchanged in content and rules from the previous version: the
 * same fields, the same validator (lib/membership/validateApplication — also
 * run again on the server), the same draft hook, the same submit endpoint and
 * the same "only a deliberate click submits" guard. What changed is the
 * presentation: a progress sidebar on desktop and a compact one on phones,
 * selection cards for the membership type, labelled and described controls,
 * animated step changes with focus moved to each new step's heading, and a
 * review screen that shows exactly which sections are incomplete.
 *
 * The membership type chosen here is a REQUEST. The server stores it as
 * `applied_role` (anything unknown becomes 'general') and the membership
 * committee sets the actual role when it approves the application.
 */
const mont = { fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' };
const BLANK = {
  applied_role: '',
  photo_data: '',
  first_name: '', last_name: '', gender: '', gender_self_described: '',
  date_of_birth: '', village: '', union_council: '',
  mobile: '', email: '',
  current_country: '', current_country_code: '',
  current_state_province: '', current_state_code: '', current_city: '',
  education_level: '', current_position: '',
  position_other: '', organization_name: '',
  profession: '', profession_other: '',
  why_join: '', contribution_areas: [], leadership_view: '', leadership_note: '',
  youth_issues: '',
  heard_about: '', heard_about_detail: '', referred_by_name: '',
  declaration_accepted: false, whatsapp_opt_in: false,
  // Password is never persisted to the draft — see the OMIT list in
  // useApplicationDraft.js.
  password: '', password_confirm: '',
};

const ROLE_ICON = {
  general: User, uc_team: Users, cec: Crown, advisory: GraduationCap,
  country_ambassador: Globe, university_ambassador: School,
};

/* Human-readable summary of one step, for the Review screen. Built from an
   explicit list rather than looping the form object, so an internal field can
   never leak onto the review page by accident. */
function reviewRows(f, key) {
  const yes = (b) => (b ? 'Yes' : 'No');
  if (key === 'R') return [['Membership type', ROLE_LABEL(f.applied_role)]];
  if (key === 'A') return [
    ['Full name', [f.first_name, f.last_name].filter(Boolean).join(' ')],
    // Their own words back to them, not the option they clicked.
    ['Gender', displayGender(f)],
    ['Date of birth', f.date_of_birth ? `${f.date_of_birth} (age ${ageFrom(f.date_of_birth) ?? '—'})` : ''],
    ['Mobile / WhatsApp', f.mobile], ['Email', f.email],
    ['Current address', [f.current_city, f.current_state_province, f.current_country]
      .filter(Boolean).join(', ')],
    ['Union Council', f.union_council], ['Village / Area', f.village],
    ['Profile photo', f.photo_data ? 'Attached' : 'Not attached'],
  ];
  if (key === 'B') return [
    ['Education', f.education_level],
    ['Profession / Field', f.profession === 'Other' ? f.profession_other : f.profession],
    ['Current position', f.current_position === 'Other' ? f.position_other : f.current_position],
    ...(needsOrganisation(f.current_position)
      ? [[organisationLabel(f.current_position), f.organization_name || '—']] : []),
  ];
  if (key === 'C') return [
    ['Why join TNR', f.why_join],
    ['Contribution areas', (f.contribution_areas || []).join(', ')],
    ['Leadership view', f.leadership_view],
    ['Explanation', f.leadership_note || '—'],
    ['Youth issues', f.youth_issues],
    ['How you heard about TNR', needsReferrer(f.heard_about)
      ? `${f.heard_about} — ${f.referred_by_name || '—'}`
      : needsHeardDetail(f.heard_about)
        ? `${f.heard_about} — ${f.heard_about_detail || '—'}`
        : f.heard_about],
  ];
  if (key === 'D') return [
    ['Declaration accepted', yes(f.declaration_accepted)],
    ['Join WhatsApp group', yes(f.whatsapp_opt_in)],
  ];
  if (key === 'V') return [
    // Never echo the password back, not even masked to its real length.
    ['Password', f.password ? 'Set' : '—'],
  ];
  return [];
}

/** Earliest and latest date of birth the age limits allow. */
function dobBounds() {
  const t = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  return {
    min: iso(new Date(t.getFullYear() - MAX_AGE - 1, t.getMonth(), t.getDate() + 1)),
    max: iso(new Date(t.getFullYear() - MIN_AGE, t.getMonth(), t.getDate())),
  };
}

/* The declaration, shown as separate statements so each can be read on its
   own. The text itself — and so what the applicant agrees to and the version
   recorded with it — is unchanged. */
const DECLARATION_POINTS = DECLARATION_TEXT.split(/(?<=\.)\s+/).filter(Boolean);

/* Step change: a fade with a slight upward entrance going forward, the
   reverse going back. Short (~0.28s); MotionConfig turns it into a plain
   swap for anyone who has asked their system for reduced motion. */
const stepMotion = {
  enter: (dir) => ({ opacity: 0, y: dir > 0 ? 18 : -14 }),
  center: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.2, 0.8, 0.2, 1] } },
  exit: (dir) => ({ opacity: 0, y: dir > 0 ? -10 : 12, transition: { duration: 0.16, ease: 'easeIn' } }),
};

export default function ApplyPage() {
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [councils, setCouncils] = useState(null);   // null = still loading
  const [touched, setTouched] = useState({});   // fields the applicant has visited
  const [tried, setTried] = useState(false);    // they have pressed Continue/Submit on this step
  /* Proof that a submission came from the button and not a keystroke. A form
     submits on Enter from any field; on the Review step a stray Enter — or an
     autofill that ends with one — must not send the application. Set by the
     button's onClick, which always runs before onSubmit. */
  const clickedSubmit = useRef(false);
  const topRef = useRef(null);
  const moved = useRef(false);
  const focusedStep = useRef(0);
  /* Focus goes to the new step's heading the moment it MOUNTS (a callback
     ref). A timer is not enough: with the exit animation the new step arrives
     a little later, and focus would land on the outgoing heading as it was
     removed — leaving it on <body>.

     ONCE PER STEP, and memoised on `step`. An inline callback ref is a new
     function on every render, so React re-attaches it after every keystroke
     and every dropdown choice — which re-ran this and scrolled the page back
     to the top each time the applicant picked a country or a village. */
  const headingRef = useCallback((el) => {
    if (!el || !moved.current || focusedStep.current === step) return;
    focusedStep.current = step;
    el.focus({ preventScroll: true });
    const top = topRef.current?.getBoundingClientRect().top;
    if (top != null && (top < 80 || top > window.innerHeight * 0.4)) {
      window.scrollTo({ top: window.scrollY + top - 96, behavior: 'smooth' });
    }
  }, [step]);

  // `set('__address', {...})` applies several fields in ONE update, so
  // cascading resets (country clears state and city) land together.
  const set = (k, v) => {
    setErr('');
    setF(p => (k.startsWith('__') ? { ...p, ...v } : { ...p, [k]: v }));
  };
  const blur = (k) => setTouched(t => ({ ...t, [k]: true }));

  // Admin-managed Union Councils and their villages.
  useEffect(() => {
    fetch('/api/public/areas', { cache: 'no-store' })
      .then(r => r.json()).then(j => setCouncils(j?.ok ? (j.councils || []) : []))
      .catch(() => setCouncils([]));
  }, []);

  // Picking a different council clears a village that no longer belongs to it.
  const setCouncil = (name) => setF(p => ({ ...p, union_council: name, village: '' }));
  const villagesFor = (name) => councils?.find(c => c.name === name)?.villages || [];
  const useAreaLists = !!councils?.length;

  const { status: draftStatus, clearDraft } = useApplicationDraft(f, setF, BLANK);
  const errors = validateApplication(f);
  const stepKey = STEPS[step].key;
  const onReview = stepKey === 'REVIEW';
  // The SAME rule the validator uses, not a second copy of it.
  const photoRequired = !photoOptionalFor(f.gender);
  // An error shows once the applicant has left that field, or after they try
  // to continue — no wall of red before they have typed anything.
  const showErr = (k) => (tried || touched[k]) ? errors[k] : '';
  const missing = Object.keys(errors).length;

  const goTo = (i) => {
    moved.current = true;
    setDir(i >= step ? 1 : -1);
    setErr(''); setTried(false);
    setStep(Math.max(0, Math.min(STEPS.length - 1, i)));
  };

  /* Scroll to and focus the first field that needs attention. After a short
     delay, so the errors just switched on have rendered. */
  const revealFirstProblem = () => setTimeout(() => {
    const el = document.querySelector('[data-invalid="true"]');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.querySelector('input:not([type=hidden]),select,textarea,button')?.focus?.({ preventScroll: true });
  }, 40);

  // Read the chosen image as a base64 data URL, downscaled to keep it small.
  function pickPhoto(file) {
    setErr('');
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type))
      return setErr('Profile photo must be a JPG, PNG or WEBP image.');
    if (file.size > 8 * 1024 * 1024)
      return setErr('Please choose an image smaller than 8 MB.');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 600;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        set('photo_data', c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => setErr('That image could not be read. Please try another file.');
      img.src = reader.result;
    };
    reader.onerror = () => setErr('Could not read that file.');
    reader.readAsDataURL(file);
  }

  const toggleArea = (a) => setF(p => ({
    ...p, contribution_areas: p.contribution_areas.includes(a)
      ? p.contribution_areas.filter(x => x !== a) : [...p.contribution_areas, a],
  }));

  /** Advance only when the current step validates, so a problem is caught on
   *  the screen that caused it rather than at the very end. */
  function next() {
    setTried(true);
    const bad = stepErrors(f, stepKey);
    const n = Object.keys(bad).length;
    if (n) {
      setErr(`Please complete this step — ${n} field${n === 1 ? '' : 's'} need${n === 1 ? 's' : ''} attention.`);
      revealFirstProblem();
      return;
    }
    goTo(step + 1);
  }
  const back = () => goTo(step - 1);

  function startOver() {
    if (!confirm('Clear every answer and start the application again?')) return;
    clearDraft();
    setF(BLANK); setTouched({}); setTried(false); setErr('');
    goTo(0);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;                          // no repeated submissions
    // Enter in a field on any earlier step means "continue", never "submit".
    if (!onReview) { next(); return; }
    // On Review it must still be the button, not a keystroke (see clickedSubmit).
    if (!clickedSubmit.current) return;
    clickedSubmit.current = false;

    setTried(true);
    if (missing) {
      const secs = incompleteSections(errors);
      setErr(`Please complete all required fields — ${missing} still need${missing === 1 ? 's' : ''} attention (${secs.join(', ')}). Use “Edit” on that section.`);
      return;
    }
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/public/membership/apply', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, declaration_version: DECLARATION_VERSION }),
      }).then(x => x.json());
      if (!r.ok) {
        setErr([r.message, r.detail].filter(Boolean).join(' — ') || 'Could not submit. Please try again.');
        setBusy(false); return;
      }
      // Success is shown only once the server has confirmed the application.
      clearDraft();
      setDone(r);
      window.scrollTo({ top: 0 });
    } catch { setErr('Network error. Please check your connection and try again.'); }
    setBusy(false);
  }

  if (done) return <Submitted done={done} gender={f.gender} />;

  const stepCount = STEPS.length;
  const jump = (i) => goTo(i);

  return (
    <MotionConfig reducedMotion="user">
    <main id="main" className="light-page min-h-screen flex flex-col bg-[#F5F7F6]" style={{ color: C.ink, ...mont }}>
      <SiteNav />
      <section className="mx-auto w-full max-w-6xl px-4 pb-16 pt-7 sm:px-6 sm:pt-10">
        {/* Masthead */}
        <header className="max-w-2xl">
          <p className="text-[11.5px] font-black uppercase tracking-[.2em] text-[#8A6A12]">Membership</p>
          <h1 className="mt-1.5 text-[1.85rem] font-black leading-tight tracking-tight text-[#063D2B] sm:text-[2.4rem]">
            Membership Application
          </h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-gray-600">
            Join Tehreek-e-Naujawanan Roundu. Every application is reviewed by the membership committee.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2 text-[12.5px] font-semibold text-[#24352D]">
            <li className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5">
              <ShieldCheck size={14} className="text-[#0B6B4F]" aria-hidden="true" /> Reviewed by the committee
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5">
              <Clock size={14} className="text-[#0B6B4F]" aria-hidden="true" /> {stepCount} short steps
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5">
              <Lock size={14} className="text-[#0B6B4F]" aria-hidden="true" /> Contact details stay private
            </li>
          </ul>
        </header>

        <div className="mt-7 grid gap-7 lg:mt-9 lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-9">
          {/* Desktop sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-2xl border border-gray-100 bg-white p-5 shadow-[0_10px_30px_-20px_rgba(6,45,33,.35)]">
              <ProgressSidebar steps={STEPS} current={step} isComplete={(k) => isStepComplete(f, k)} onJump={jump} />
              <DraftNote status={draftStatus} onStartOver={startOver} />
            </div>
          </aside>

          <div ref={topRef} className="min-w-0">
            {/* Phones and tablets: progress above the form */}
            <div className="mb-5 rounded-2xl border border-gray-100 bg-white p-4 shadow-[0_8px_24px_-18px_rgba(6,45,33,.35)] sm:p-5 lg:hidden">
              <ProgressCompact steps={STEPS} current={step} isComplete={(k) => isStepComplete(f, k)} />
              <ProgressHorizontal steps={STEPS} current={step} isComplete={(k) => isStepComplete(f, k)} onJump={jump} />
              <DraftNote status={draftStatus} onStartOver={startOver} compact />
            </div>

            <form onSubmit={submit} noValidate>
              <AnimatePresence mode="wait" custom={dir} initial={false}>
                <motion.div key={stepKey} custom={dir} variants={stepMotion}
                  initial="enter" animate="center" exit="exit" className="space-y-5">
                  {/* Step heading — focused on every step change */}
                  <div>
                    <p className="hidden text-[11.5px] font-black uppercase tracking-[.18em] text-[#8A6A12] md:block">
                      Step {step + 1} of {stepCount}
                    </p>
                    <h2 ref={headingRef} tabIndex={-1}
                      className="mt-0.5 text-[1.45rem] font-black leading-tight text-[#063D2B] outline-none sm:text-[1.65rem]">
                      {STEPS[step].title}
                    </h2>
                    <p className="mt-1 text-[14px] leading-relaxed text-gray-600">{STEPS[step].blurb}</p>
                  </div>

                  {/* ── 1. Membership type ── */}
                  {stepKey === 'R' && (
                    <Section>
                      <fieldset data-invalid={showErr('applied_role') ? 'true' : undefined}>
                        <legend className="mb-3 text-[13px] font-bold text-[#24352D]">
                          How would you like to join? <span className="text-[#B42318]" aria-hidden="true">*</span>
                        </legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {ROLES.map(r => (
                            <RoleCard key={r.key} role={r} on={f.applied_role === r.key}
                              onPick={() => { set('applied_role', r.key); blur('applied_role'); }} />
                          ))}
                        </div>
                        {showErr('applied_role') && (
                          <p className="tnr-field-err mt-3 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#B42318]">
                            <AlertCircle size={14} aria-hidden="true" /> {showErr('applied_role')}
                          </p>
                        )}
                      </fieldset>
                      <div className="flex gap-3 rounded-xl px-4 py-3.5 text-[13px] leading-relaxed"
                        style={{ background: 'rgba(200,154,43,.10)', color: '#6B5010' }}>
                        <Info size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <p>
                          <b>Please note:</b> select Union Council Team, Central Executive Committee or
                          Advisory Council <b>only if you already hold that position</b>. If you do not,
                          please select General Member. Your choice is a request — the membership
                          committee confirms your membership type when it reviews your application.
                        </p>
                      </div>
                    </Section>
                  )}

                  {/* ── 2. Personal information ── */}
                  {stepKey === 'A' && (
                    <>
                      <Section title="Profile photo" desc="A clear, passport-style photo. It appears on your membership card.">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center"
                          data-invalid={showErr('photo_data') ? 'true' : undefined}>
                          <div className="grid h-32 w-28 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50">
                            {f.photo_data
                              ? <img src={f.photo_data} alt="Your selected photo" className="h-full w-full object-cover" />
                              /* The exact placeholder that will represent her across
                                 the site, so the choice is informed. */
                              : <Avatar gender={f.gender} name="Placeholder" className="h-full w-full" rounded="rounded-none" />}
                          </div>
                          <div className="min-w-0 flex-1 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#0B6B4F] px-4 text-[14px] font-bold text-white
                                transition-colors hover:bg-[#095A43] focus-within:ring-4 focus-within:ring-[#0B6B4F]/25">
                                <Camera size={16} aria-hidden="true" />
                                {f.photo_data ? 'Change photo' : 'Upload photo'}
                                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
                                  aria-label={`Profile photo${photoRequired ? ' (required)' : ' (optional)'}`}
                                  onChange={e => pickPhoto(e.target.files?.[0])} />
                              </label>
                              {f.photo_data && (
                                <button type="button" onClick={() => set('photo_data', '')}
                                  className="min-h-[44px] rounded-xl px-3 text-[13.5px] font-semibold text-[#B42318] hover:bg-red-50">
                                  Remove
                                </button>
                              )}
                              <span className="text-[12.5px] text-gray-500">
                                JPG, PNG or WEBP · {photoRequired ? <b className="text-[#24352D]">required</b> : 'optional'}
                              </span>
                            </div>
                            {/* Shown to everyone, before the gender field. */}
                            <p className="rounded-xl px-3 py-2.5 text-[12.5px] leading-relaxed"
                              style={{ background: 'rgba(11,107,79,.07)', color: '#0B5C44' }}>
                              For female applicants, uploading your photo is <b>optional</b> if you have
                              privacy concerns. A respectful icon will be shown instead.
                            </p>
                            {showErr('photo_data') && (
                              <p className="tnr-field-err flex items-center gap-1.5 text-[12.5px] font-semibold text-[#B42318]">
                                <AlertCircle size={14} aria-hidden="true" /> {showErr('photo_data')}
                              </p>
                            )}
                          </div>
                        </div>
                      </Section>

                      <Section title="About you">
                        <Grid>
                          <Field label="First name" req error={showErr('first_name')}>
                            <Input value={f.first_name} onChange={v => set('first_name', v)} autoComplete="given-name"
                              onBlur={() => blur('first_name')} bad={!!showErr('first_name')} />
                          </Field>
                          <Field label="Last name" req error={showErr('last_name')}>
                            <Input value={f.last_name} onChange={v => set('last_name', v)} autoComplete="family-name"
                              onBlur={() => blur('last_name')} bad={!!showErr('last_name')} />
                          </Field>
                          <Field label="Gender" req error={showErr('gender')}>
                            <Select value={f.gender} options={GENDERS}
                              onChange={v => set('__gender', {
                                gender: v,
                                // Moving off the self-describe option drops the typed text.
                                ...(v === GENDER_SELF_DESCRIBE ? {} : { gender_self_described: '' }),
                              })}
                              onBlur={() => blur('gender')} bad={!!showErr('gender')} />
                          </Field>
                          {f.gender === GENDER_SELF_DESCRIBE && (
                            <Field label="Describe your gender" req error={showErr('gender_self_described')}>
                              <Input value={f.gender_self_described} maxLength={60}
                                onChange={v => set('gender_self_described', v)} placeholder="In your own words"
                                onBlur={() => blur('gender_self_described')} bad={!!showErr('gender_self_described')} />
                            </Field>
                          )}
                          {/* min/max bound the picker; the validator still checks. */}
                          <Field label="Date of birth" req error={showErr('date_of_birth')}
                            hint={`Membership is open to ages ${MIN_AGE}–${MAX_AGE}.`}>
                            <Input type="date" value={f.date_of_birth} onChange={v => set('date_of_birth', v)}
                              min={dobBounds().min} max={dobBounds().max} autoComplete="bday"
                              onBlur={() => blur('date_of_birth')} bad={!!showErr('date_of_birth')} />
                          </Field>
                        </Grid>
                      </Section>

                      <Section title="Contact details" desc="Used by the membership committee to reach you. Never shown publicly.">
                        <Grid>
                          <Field label="Mobile / WhatsApp number" req error={showErr('mobile')}
                            hint="Pick your country code, then type the number.">
                            <Phone value={f.mobile} onChange={v => set('mobile', v)}
                              onBlur={() => blur('mobile')} bad={!!showErr('mobile')} />
                          </Field>
                          <Field label="Email address" req error={showErr('email')}
                            hint="You will sign in with this email once approved.">
                            <Input type="email" value={f.email} onChange={v => set('email', v)} inputMode="email"
                              autoComplete="email" placeholder="name@example.com"
                              onBlur={() => blur('email')} bad={!!showErr('email')} />
                          </Field>
                        </Grid>
                      </Section>

                      {/* Where the applicant lives now — members are all over the world. */}
                      <Section title="Current address" desc="Where you live now.">
                        <AddressSelect f={f} set={set} blur={blur} showErr={showErr}
                          Field={Field} Select={Select} Input={Input} />
                      </Section>

                      {/* Home area in Roundu — what the village and UC statistics are built from. */}
                      <Section title="Permanent address — Roundu" desc="Your home Union Council and village, even if you live elsewhere now.">
                        <Grid>
                          <Field label="Union Council in Roundu" req error={showErr('union_council')}>
                            {useAreaLists
                              ? <Select value={f.union_council} onChange={setCouncil} options={councils.map(c => c.name)}
                                  onBlur={() => blur('union_council')} bad={!!showErr('union_council')} />
                              : <Input value={f.union_council} onChange={v => set('union_council', v)} placeholder="e.g. Roundu"
                                  onBlur={() => blur('union_council')} bad={!!showErr('union_council')} />}
                          </Field>
                          <Field label="Village / Area" req error={showErr('village')}>
                            {useAreaLists
                              ? <Select value={f.village} onChange={v => set('village', v)}
                                  options={villagesFor(f.union_council)}
                                  placeholder={f.union_council ? 'Select…' : 'Choose a Union Council first'}
                                  disabled={!f.union_council}
                                  onBlur={() => blur('village')} bad={!!showErr('village')} />
                              : <Input value={f.village} onChange={v => set('village', v)}
                                  onBlur={() => blur('village')} bad={!!showErr('village')} />}
                          </Field>
                        </Grid>
                      </Section>
                    </>
                  )}

                  {/* ── 3. Education & profession ── */}
                  {stepKey === 'B' && (
                    <>
                      <Section title="Education">
                        <Field label="Highest level of education" req error={showErr('education_level')}>
                          <Select value={f.education_level} onChange={v => set('education_level', v)} options={EDUCATION_LEVELS}
                            onBlur={() => blur('education_level')} bad={!!showErr('education_level')} />
                        </Field>
                      </Section>
                      <Section title="Work & profession">
                        <Grid>
                          <Field label="Current position" req error={showErr('current_position')}>
                            <Select value={f.current_position} onChange={v => set('current_position', v)} options={POSITIONS}
                              onBlur={() => blur('current_position')} bad={!!showErr('current_position')} />
                          </Field>
                          {f.current_position === 'Other' && (
                            <Field label="Please specify your position" req error={showErr('position_other')}>
                              <Input value={f.position_other} onChange={v => set('position_other', v)}
                                placeholder="Type your current position"
                                onBlur={() => blur('position_other')} bad={!!showErr('position_other')} />
                            </Field>
                          )}
                          {/* One column, organization_name, with a label that follows the
                              position — hidden for positions with no organisation. */}
                          {needsOrganisation(f.current_position) && (
                            <Field label={organisationLabel(f.current_position)}
                              req={!organisationOptional(f.current_position)} error={showErr('organization_name')}
                              hint={suggestsUniversity(f.current_position) ? 'Search by name or short name (e.g. KIU). Studying abroad? Just type it.' : undefined}>
                              {suggestsUniversity(f.current_position) ? (
                                <Combo value={f.organization_name} options={PK_UNIVERSITY_OPTIONS}
                                  placeholder="Type your university…"
                                  onChange={v => set('organization_name', v)}
                                  onBlur={() => blur('organization_name')} bad={!!showErr('organization_name')} />
                              ) : (
                                <Input value={f.organization_name} onChange={v => set('organization_name', v)}
                                  autoComplete="organization"
                                  onBlur={() => blur('organization_name')} bad={!!showErr('organization_name')} />
                              )}
                            </Field>
                          )}
                          <Field label="Profession / field" req error={showErr('profession')}>
                            <Combo value={f.profession} options={PROFESSIONS} placeholder="Type to search…"
                              onChange={v => set('__profession', {
                                profession: v,
                                // Moving off "Other" drops the custom text.
                                ...(v === 'Other' ? {} : { profession_other: '' }),
                              })}
                              onBlur={() => blur('profession')} bad={!!showErr('profession')} />
                          </Field>
                          {f.profession === 'Other' && (
                            <Field label="Specify your profession" req error={showErr('profession_other')}>
                              <Input value={f.profession_other} onChange={v => set('profession_other', v)}
                                placeholder="Enter your profession"
                                onBlur={() => blur('profession_other')} bad={!!showErr('profession_other')} />
                            </Field>
                          )}
                        </Grid>
                      </Section>
                    </>
                  )}

                  {/* ── 4. Motivation & contribution ── */}
                  {stepKey === 'C' && (
                    <>
                      <Section title="Why TNR">
                        <Field group label="Why do you want to join تحریک نوجوانان روندو؟" req error={showErr('why_join')}>
                          <div role="radiogroup" className="flex flex-wrap gap-2">
                            {WHY_JOIN_OPTIONS.map(o => (
                              <Chip key={o} radio on={f.why_join === o} onClick={() => set('why_join', o)}>{o}</Chip>
                            ))}
                          </div>
                        </Field>
                        <Field group label="Which areas are you most interested in contributing to?" req
                          error={showErr('contribution_areas')} hint="Choose as many as you like.">
                          <div className="flex flex-wrap gap-2">
                            {CONTRIBUTION_AREAS.map(a => (
                              <Chip key={a} on={f.contribution_areas.includes(a)} onClick={() => toggleArea(a)}>{a}</Chip>
                            ))}
                          </div>
                        </Field>
                      </Section>

                      <Section title="Roundu’s future">
                        <Field group label="Do you believe educated and visionary leadership is important for the future of Roundu?" req
                          error={showErr('leadership_view')}>
                          <div role="radiogroup" className="flex flex-wrap gap-2">
                            {LEADERSHIP_OPTIONS.map(o => (
                              <Chip key={o} radio on={f.leadership_view === o} onClick={() => set('leadership_view', o)}>{o}</Chip>
                            ))}
                          </div>
                        </Field>
                        <Field label="Would you like to explain your answer?" hint="A few sentences is plenty.">
                          <Textarea value={f.leadership_note} onChange={v => set('leadership_note', v)} rows={4} maxLength={1000} />
                        </Field>
                        <Field group label="What are the biggest issues facing the youth of Roundu today?" req error={showErr('youth_issues')}>
                          <div role="radiogroup" className="flex flex-wrap gap-2">
                            {YOUTH_ISSUE_OPTIONS.map(o => (
                              <Chip key={o} radio on={f.youth_issues === o} onClick={() => set('youth_issues', o)}>{o}</Chip>
                            ))}
                          </div>
                        </Field>
                      </Section>

                      <Section title="How you found us">
                        <Field group label="How did you hear about TNR?" req error={showErr('heard_about')}>
                          <div role="radiogroup" className="flex flex-wrap gap-2">
                            {HEARD_ABOUT.map(o => (
                              <Chip key={o} radio on={f.heard_about === o}
                                /* Clear the follow-ups when the answer changes. */
                                onClick={() => setF(p => ({ ...p, heard_about: o, referred_by_name: '', heard_about_detail: '' }))}>
                                {o}
                              </Chip>
                            ))}
                          </div>
                        </Field>
                        {needsReferrer(f.heard_about) && (
                          <Field label="Name of the member who referred you" req error={showErr('referred_by_name')}
                            hint="Their full name helps the committee thank the right person.">
                            <Input value={f.referred_by_name} onChange={v => set('referred_by_name', v)} maxLength={120}
                              placeholder="Their full name as registered with TNR"
                              onBlur={() => blur('referred_by_name')} bad={!!showErr('referred_by_name')} />
                          </Field>
                        )}
                        {needsHeardDetail(f.heard_about) && (
                          <Field label="Where did you hear about us?" req error={showErr('heard_about_detail')}>
                            <Input value={f.heard_about_detail} onChange={v => set('heard_about_detail', v)} maxLength={200}
                              placeholder="e.g. a friend, a poster, a school event"
                              onBlur={() => blur('heard_about_detail')} bad={!!showErr('heard_about_detail')} />
                          </Field>
                        )}
                      </Section>
                    </>
                  )}

                  {/* ── 5. Password ── */}
                  {stepKey === 'V' && (
                    <Section title="Sign-in password"
                      desc="You will use your email and this password to sign in once your application is approved — no need to wait for a link by email.">
                      <Grid>
                        <Field label="Password" req error={showErr('password')}>
                          <PasswordInput value={f.password} onChange={v => set('password', v)}
                            onBlur={() => blur('password')} bad={!!showErr('password')} />
                        </Field>
                        <Field label="Confirm password" req error={showErr('password_confirm')}>
                          <PasswordInput value={f.password_confirm} onChange={v => set('password_confirm', v)}
                            onBlur={() => blur('password_confirm')} bad={!!showErr('password_confirm')} />
                        </Field>
                      </Grid>
                      <PasswordRules pw={f.password} confirm={f.password_confirm} />
                    </Section>
                  )}

                  {/* ── 6. Declaration ── */}
                  {stepKey === 'D' && (
                    <>
                      <Section title="Membership declaration" desc="Please read each statement.">
                        <ul className="space-y-2.5">
                          {DECLARATION_POINTS.map((p) => (
                            <li key={p} className="flex gap-3 rounded-xl bg-[#F6F8F7] px-4 py-3 text-[14px] leading-relaxed text-[#2D3B34]">
                              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#0B6B4F]" aria-hidden="true" />
                              <span>{p}</span>
                            </li>
                          ))}
                        </ul>
                        <div data-invalid={showErr('declaration_accepted') ? 'true' : undefined}>
                          <CheckCard checked={f.declaration_accepted} onChange={v => set('declaration_accepted', v)}
                            required bad={!!showErr('declaration_accepted')}>
                            I have read the declaration above and I agree to it.
                          </CheckCard>
                          {showErr('declaration_accepted') && (
                            <p className="tnr-field-err mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#B42318]">
                              <AlertCircle size={14} aria-hidden="true" /> {showErr('declaration_accepted')}
                            </p>
                          )}
                        </div>
                      </Section>

                      <Section title="How your information is used">
                        <ul className="space-y-2 text-[13.5px] leading-relaxed text-gray-600">
                          <li className="flex gap-2.5"><Eye size={16} className="mt-0.5 shrink-0 text-[#0B6B4F]" aria-hidden="true" />
                            <span>Once approved, you appear in the public TNR members directory with your name, photo, village, Union Council, education and work details, and the areas you chose to contribute to.</span></li>
                          <li className="flex gap-2.5"><Lock size={16} className="mt-0.5 shrink-0 text-[#0B6B4F]" aria-hidden="true" />
                            <span>Your mobile number, email, date of birth and current address are never shown publicly. They are used by the membership committee to review your application and to contact you.</span></li>
                          <li className="flex gap-2.5"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#0B6B4F]" aria-hidden="true" />
                            <span>Nothing is published until the committee approves your application.</span></li>
                        </ul>
                      </Section>

                      <Section title="WhatsApp group" desc="Optional.">
                        <CheckCard checked={f.whatsapp_opt_in} onChange={v => set('whatsapp_opt_in', v)}>
                          I would like to join the official WhatsApp Group of Tehreek-e-Naujawanan Roundu.
                        </CheckCard>
                        <p className="text-[12.5px] text-gray-500">The group link is shared only with approved members after login.</p>
                      </Section>
                    </>
                  )}

                  {/* ── 7. Review & submit ── */}
                  {onReview && (
                    <>
                      {STEPS.slice(0, STEPS.length - 1).map((st, i) => {
                        const n = Object.keys(stepErrors(f, st.key)).length;
                        return (
                          <section key={st.key}
                            className={`rounded-2xl border bg-white p-5 shadow-[0_10px_30px_-22px_rgba(6,45,33,.35)] sm:p-6
                              ${n ? 'border-[#F0C2BC]' : 'border-gray-100'}`}>
                            <header className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <span className={`grid h-7 w-7 place-items-center rounded-full text-[12px] font-black
                                  ${n ? 'bg-[#FDECEA] text-[#B42318]' : 'bg-[#0B6B4F] text-white'}`}>
                                  {n ? '!' : <Check size={14} strokeWidth={3.2} aria-hidden="true" />}
                                </span>
                                <h3 className="text-[15px] font-black text-[#063D2B]">{st.title}</h3>
                                {n > 0 && (
                                  <span className="rounded-full bg-[#FDECEA] px-2 py-0.5 text-[11.5px] font-bold text-[#B42318]">
                                    {n} required field{n === 1 ? '' : 's'} missing
                                  </span>
                                )}
                              </div>
                              <button type="button" onClick={() => goTo(i)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-[13px] font-bold text-[#0B6B4F]
                                  hover:border-[#0B6B4F]/50 hover:bg-[#0B6B4F]/[.04] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B6B4F]/15"
                                aria-label={`Edit ${st.title}`}>
                                <Pencil size={14} aria-hidden="true" /> Edit
                              </button>
                            </header>
                            <dl className="mt-4 divide-y divide-gray-100">
                              {reviewRows(f, st.key).map(([k, v]) => (
                                <div key={k} className="grid gap-1 py-2.5 text-[14px] sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4">
                                  <dt className="text-gray-500">{k}</dt>
                                  <dd className="break-words font-semibold text-[#24352D]">
                                    {v || <span className="font-semibold text-[#B42318]">Not provided</span>}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </section>
                        );
                      })}
                      <p className="rounded-xl bg-white px-4 py-3 text-[13px] leading-relaxed text-gray-600 ring-1 ring-gray-100">
                        By submitting, you confirm the answers above are correct. Your application is reviewed by
                        the membership committee, and membership becomes active only after approval — you will
                        receive a reference number to track it.
                      </p>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>

              <AnimatePresence>
                {err && (
                  <motion.div key="err" role="alert"
                    initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="mt-5 flex gap-2.5 rounded-xl border border-[#F0C2BC] bg-[#FFF5F4] px-4 py-3 text-[13.5px] font-semibold text-[#9B1C14]">
                    <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{err}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── Navigation ──
                  Not pinned to the bottom of the screen on phones: the site's own
                  bottom navigation bar lives there, and two stacked bars would
                  cover the form. */}
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                {step > 0 ? (
                  <button type="button" onClick={back} disabled={busy}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-6 text-[15px] font-bold text-[#063D2B]
                      transition-[background-color,border-color,transform] duration-200 hover:border-gray-300 hover:bg-gray-50 active:scale-[.98]
                      disabled:opacity-40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B6B4F]/15 sm:w-auto">
                    <ArrowLeft size={17} aria-hidden="true" /> Previous
                  </button>
                ) : <span className="hidden sm:block" />}
                {!onReview ? (
                  /* Kept clickable on purpose: a disabled button gives no reason
                     why, so pressing it shows exactly what is still missing. */
                  <button type="button" onClick={next} className={primaryBtn}
                    style={{ background: 'linear-gradient(180deg,#0E7A59,#0A5A42)' }}>
                    Continue <ArrowRight size={17} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                ) : (
                  <button type="submit" disabled={busy} aria-busy={busy || undefined}
                    onClick={() => { clickedSubmit.current = true; }} className={primaryBtn}
                    style={{ background: 'linear-gradient(180deg,#0E7A59,#0A5A42)' }}>
                    {busy ? (
                      <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" aria-hidden="true" />
                        Submitting…</>
                    ) : <>Submit Membership Application <ArrowRight size={17} aria-hidden="true" /></>}
                  </button>
                )}
              </div>
              <p className="mt-5 text-center text-[13px] text-gray-600 sm:text-left">
                Already applied? <a href="/membership/status" className="font-bold text-[#0B6B4F] hover:underline">Check your application status</a>
              </p>
            </form>
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
    </MotionConfig>
  );
}

const primaryBtn =
  'group inline-flex h-12 items-center justify-center gap-2 rounded-xl px-7 text-[15px] font-black text-white ' +
  'shadow-[0_10px_24px_-12px_rgba(6,61,43,.75)] ring-1 ring-[#C89A2B]/40 transition-[filter,transform,box-shadow] duration-200 ' +
  'hover:brightness-110 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60 ' +
  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C89A2B]/50 sm:min-w-[220px]';

/* Which sections still have problems, for the Review error message. Uses the
   validator's own field→step map, so conditional fields count too. */
function incompleteSections(errors) {
  return STEPS.slice(0, STEPS.length - 1)
    .filter(st => fieldsInStep(st.key).some(k => errors[k]))
    .map(st => st.title);
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

/** A membership type, as a selectable card. A real radio underneath, so the
 *  arrow keys, Tab and screen readers behave as for any radio group. */
function RoleCard({ role, on, onPick }) {
  const Icon = ROLE_ICON[role.key] || User;
  return (
    <label className="relative block cursor-pointer">
      <input type="radio" name="applied_role" value={role.key} checked={on} onChange={onPick} className="peer sr-only" />
      <div className={`flex h-full items-start gap-3.5 rounded-2xl border-2 p-4 transition-[border-color,background-color,box-shadow] duration-200
        peer-focus-visible:ring-4 peer-focus-visible:ring-[#0B6B4F]/20
        ${on ? 'border-[#0B6B4F] bg-[#0B6B4F]/[.045] shadow-[0_10px_26px_-16px_rgba(6,61,43,.6)]'
          : 'border-gray-200 bg-white hover:border-[#0B6B4F]/40 hover:shadow-[0_8px_20px_-16px_rgba(6,61,43,.5)]'}`}>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors duration-200
          ${on ? 'bg-[#0B6B4F] text-white' : 'bg-[#0B6B4F]/[.08] text-[#0B6B4F]'}`}>
          <Icon size={20} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-black leading-tight text-[#063D2B]">{role.label}</span>
          <span className="mt-1 block text-[13px] leading-snug text-gray-600">{role.blurb}</span>
          <span className="mt-2 block text-[11.5px] font-bold text-[#0B6B4F]">After approval: {role.portal}</span>
        </span>
        <span aria-hidden="true"
          className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors duration-200
            ${on ? 'border-[#0B6B4F] bg-[#0B6B4F] text-white' : 'border-gray-300 bg-white'}`}>
          <AnimatePresence>
            {on && (
              <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }}
                transition={{ duration: 0.2 }}>
                <Check size={14} strokeWidth={3.2} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </div>
    </label>
  );
}

/** A checkbox as a full-width card — a large target, label beside it. */
function CheckCard({ checked, onChange, children, required, bad }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors duration-200
      has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[#0B6B4F]/20
      ${checked ? 'border-[#0B6B4F] bg-[#0B6B4F]/[.045]' : bad ? 'border-[#E5A29B] bg-[#FFF7F6]' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
      <input type="checkbox" checked={!!checked} required={required} aria-required={required || undefined}
        aria-invalid={bad || undefined} onChange={e => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#0B6B4F]" />
      <span className="text-[14px] font-semibold leading-relaxed text-[#24352D]">
        {children}{required && <span className="text-[#B42318]" aria-hidden="true"> *</span>}
      </span>
    </label>
  );
}

/** The phone control, given the Field's id so its label points at it. */
function Phone(props) {
  const { id } = useFieldIds();
  return <PhoneInput id={id} {...props} />;
}

/** Password box with show/hide. */
function PasswordInput({ value, onChange, onBlur, bad }) {
  const { id, describedBy } = useFieldIds();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} autoComplete="new-password" value={value || ''}
        onBlur={onBlur} onChange={e => onChange(e.target.value)}
        aria-invalid={bad || undefined} aria-describedby={describedBy}
        className={`${ring(bad)} h-12 pr-12`} />
      <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700">
        {show ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
      </button>
    </div>
  );
}

/** Live checklist — the same three rules the validator applies. */
function PasswordRules({ pw = '', confirm = '' }) {
  const rules = [
    ['At least 8 characters', pw.length >= 8],
    ['At least one letter and one number', /[a-zA-Z]/.test(pw) && /\d/.test(pw)],
    ['Both passwords match', !!pw && pw === confirm],
  ];
  return (
    <ul className="grid gap-1.5 sm:grid-cols-3" aria-label="Password requirements">
      {rules.map(([t, ok]) => (
        <li key={t} className={`flex items-center gap-2 text-[12.5px] font-semibold transition-colors duration-200 ${ok ? 'text-[#0B6B4F]' : 'text-gray-500'}`}>
          <span className={`grid h-4 w-4 place-items-center rounded-full transition-colors duration-200 ${ok ? 'bg-[#0B6B4F] text-white' : 'bg-gray-200'}`} aria-hidden="true">
            {ok && <Check size={11} strokeWidth={3.5} />}
          </span>
          {t}<span className="sr-only">{ok ? ' — met' : ' — not yet'}</span>
        </li>
      ))}
    </ul>
  );
}

/** Draft status + start again. */
function DraftNote({ status, onStartOver, compact }) {
  return (
    <div className={`${compact ? 'mt-4 border-t border-gray-100 pt-3' : 'mt-6 border-t border-gray-100 pt-4'} flex flex-wrap items-center justify-between gap-2`}>
      <p className="text-[12px] leading-snug text-gray-500" aria-live="polite">
        {status === 'restored' ? 'Your unfinished application was restored.'
          : status === 'saved' ? 'Saved in this browser tab. Closing the tab clears it.'
            : 'Answers are kept in this tab as you go.'}
      </p>
      <button type="button" onClick={onStartOver}
        className="inline-flex items-center gap-1 text-[12px] font-bold text-gray-500 hover:text-[#B42318]">
        <RotateCcw size={12} aria-hidden="true" /> Start over
      </button>
    </div>
  );
}

/** Shown only after the server has confirmed the application. */
function Submitted({ done, gender }) {
  const group = whatsappGroupFor(gender);
  return (
    <MotionConfig reducedMotion="user">
    <main id="main" className="light-page min-h-screen flex flex-col bg-[#F5F7F6]" style={{ color: C.ink, ...mont }}>
      <SiteNav />
      <section className="flex-1 grid place-items-center px-4 py-14 sm:py-20">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
          className="w-full max-w-lg rounded-3xl border border-gray-100 bg-white p-7 text-center shadow-[0_24px_60px_-30px_rgba(6,45,33,.45)] sm:p-9">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#0B6B4F]/10">
            <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
              <motion.circle cx="22" cy="22" r="19" fill="none" stroke="#0B6B4F" strokeWidth="3"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, ease: 'easeOut' }} />
              <motion.path d="M13 22.5l6 6 12-13" fill="none" stroke="#0B6B4F" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.4, ease: 'easeOut' }} />
            </svg>
          </div>
          <h1 className="mt-5 text-[1.6rem] font-black text-[#063D2B]">Application submitted</h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-gray-600">
            Thank you for applying to Tehreek-e-Naujawanan Roundu. Your application is now pending review by the membership committee.
          </p>
          {/* The one thing on this screen the applicant must keep. */}
          <div className="mt-6 rounded-2xl p-5" style={{ background: 'linear-gradient(150deg,#0E5138,#063D2B)' }}>
            <div className="text-[11px] font-bold uppercase tracking-[.2em] text-white/60">Reference number</div>
            <div className="mt-1 font-mono text-2xl font-black tracking-wider text-[#E4C25B]">{done.reference_no}</div>
          </div>
          <p className="mt-3 text-[12.5px] text-gray-500">Save this number. You need it with your email to check your application status.</p>

          {/* WhatsApp group follows the gender given; anyone who self-described
              or preferred not to say is not guessed at. */}
          {group ? (
            <div className="mt-6 rounded-2xl border p-5 text-left" style={{ borderColor: 'rgba(37,211,102,.45)', background: 'rgba(37,211,102,.07)' }}>
              <div className="flex items-start gap-3">
                <MessageCircle size={22} className="shrink-0 text-[#128C4B]" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="text-[15px] font-extrabold text-[#063D2B]">Join the TNR WhatsApp group</h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-gray-600">
                    Members share announcements, opportunities and day-to-day discussion here. You can join now while your application is reviewed.
                  </p>
                  <a href={group} target="_blank" rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-bold text-white" style={{ background: '#1FA855' }}>
                    Open WhatsApp group <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-6 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-[13px] text-gray-600">
              TNR runs separate WhatsApp groups for women and men. Please contact the membership committee and they will add you to the right one.
            </p>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a href="/membership/status" className={`${primaryBtn} flex-1`} style={{ background: 'linear-gradient(180deg,#0E7A59,#0A5A42)' }}>
              Check status
            </a>
            <a href="/" className="inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-gray-200 bg-white text-[15px] font-bold text-[#063D2B] hover:bg-gray-50">
              Back to home
            </a>
          </div>
        </motion.div>
      </section>
      <SiteFooter />
    </main>
    </MotionConfig>
  );
}
