'use client';
import { useEffect, useState } from 'react';
import { mGet, mPost, getToken } from '@/components/member/memberApi';
import {
  GENDERS, GENDER_SELF_DESCRIBE, EDUCATION_LEVELS, POSITIONS, PROFESSIONS,
} from '@/lib/membership/options';
import {
  organisationLabel, needsOrganisation, organisationOptional, suggestsUniversity, MIN_AGE, MAX_AGE,
} from '@/lib/membership/validateApplication';
import { PK_UNIVERSITY_OPTIONS } from '@/lib/edu/pakistanUniversities';
import AddressSelect from '@/components/membership/AddressSelect';
import { Field, Input, Select, Combo, Section, Grid } from '@/components/membership/apply/formUi';
import { LATER_KEY } from '@/lib/membership/onboarding';

/* Complete your profile — shown once after sign-in when required details are
 * missing (see lib/membership/onboarding.js), before the dashboard.
 *
 * Only the fields that are actually empty are asked for; anything already on
 * record is shown as text or pre-filled. */

const has = (v) => v !== null && v !== undefined && String(v).trim() !== '';

export default function CompleteProfilePage() {
  const [m, setM] = useState(null);        // the record as stored
  const [f, setF] = useState(null);        // the form
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!getToken()) { window.location.href = '/member/login?next=/member/complete-profile'; return; }
    mGet('/api/member/complete-profile').then(r => {
      if (!r?.ok) { setMsg(r?.message || 'Could not load your details.'); return; }
      if (!r.missing?.length) { window.location.href = '/member/dashboard'; return; }
      const x = r.member;
      setM(x);
      setF({
        gender: '', gender_self_described: '', date_of_birth: '', education_level: '',
        current_position: '', position_other: '',
        organization_name: x.organization_name || '',
        profession: x.profession || '', profession_other: x.profession_other || '',
        current_country: x.current_country || '', current_country_code: x.current_country_code || '',
        current_state_province: x.current_state_province || '', current_state_code: x.current_state_code || '',
        current_city: x.current_city || '',
        photo_data: '',
      });
    });
  }, []);

  const set = (k, v) => {
    setMsg('');
    setF(p => (k.startsWith('__') ? { ...p, ...v } : { ...p, [k]: v }));
    setErrors(e => {
      const keys = k.startsWith('__') ? Object.keys(v) : [k];
      if (!keys.some(x => e[x])) return e;
      const n = { ...e }; keys.forEach(x => delete n[x]); return n;
    });
  };
  const blur = (k) => setTouched(t => ({ ...t, [k]: true }));
  const showErr = (k) => errors[k] || '';

  function pickPhoto(file) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return setErrors(e => ({ ...e, photo_data: 'Use a JPG, PNG or WEBP image.' }));
    if (file.size > 8 * 1024 * 1024) return setErrors(e => ({ ...e, photo_data: 'Please choose an image smaller than 8 MB.' }));
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        set('photo_data', c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => setErrors(e => ({ ...e, photo_data: 'That image could not be read. Please try another file.' }));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    const r = await mPost('/api/member/complete-profile', f);
    setBusy(false);
    if (!r?.ok) {
      setErrors(r?.errors || {});
      setMsg(r?.message || 'Could not save your details.');
      setTimeout(() => document.querySelector('[data-invalid="true"], [aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
      return;
    }
    try { sessionStorage.removeItem(LATER_KEY); } catch { /* private mode */ }
    window.location.href = '/member/dashboard';
  }

  function later() {
    try { sessionStorage.setItem(LATER_KEY, '1'); } catch { /* private mode */ }
    window.location.href = '/member/dashboard';
  }

  if (!f) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F6F8F7] px-4 text-center">
        <p className="text-sm text-gray-600">{msg || 'Loading…'}</p>
      </main>
    );
  }

  // The position on record wins; otherwise what is being chosen now.
  const position = has(m.current_position) ? m.current_position
    : (f.current_position === 'Other' ? f.position_other : f.current_position);

  return (
    <main className="min-h-screen bg-[#F6F8F7] px-4 py-8 sm:py-12">
      <form onSubmit={submit} noValidate className="mx-auto max-w-3xl space-y-5">
        <header className="rounded-2xl p-6 text-white sm:p-7"
          style={{ background: 'linear-gradient(140deg,#0B6B4F,#063D2B)' }}>
          <p className="text-[11.5px] font-extrabold uppercase tracking-[.22em] text-[#E8C976]">TNR Member Portal</p>
          <h1 className="mt-2 text-[24px] font-black leading-tight sm:text-[28px]">Complete your profile</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-white/80">
            Assalam-o-Alaikum {m.first_name}. A few details are missing from your membership record
            ({m.membership_id}). Please fill them in to continue to your dashboard.
          </p>
        </header>

        {(!has(m.gender) || !has(m.date_of_birth) || !m.photo_url) && (
          <Section title="About you">
            <Grid>
              {!has(m.gender) && (
                <Field label="Gender" req error={showErr('gender')}>
                  <Select value={f.gender} options={GENDERS}
                    onChange={v => set('__gender', { gender: v, ...(v === GENDER_SELF_DESCRIBE ? {} : { gender_self_described: '' }) })}
                    onBlur={() => blur('gender')} bad={!!showErr('gender')} />
                </Field>
              )}
              {!has(m.gender) && f.gender === GENDER_SELF_DESCRIBE && (
                <Field label="Describe your gender" req error={showErr('gender_self_described')}>
                  <Input value={f.gender_self_described} maxLength={60} placeholder="In your own words"
                    onChange={v => set('gender_self_described', v)}
                    onBlur={() => blur('gender_self_described')} bad={!!showErr('gender_self_described')} />
                </Field>
              )}
              {!has(m.date_of_birth) && (
                <Field label="Date of birth" req error={showErr('date_of_birth')}
                  hint={`Membership is for ages ${MIN_AGE}–${MAX_AGE}.`}>
                  <Input type="date" value={f.date_of_birth} onChange={v => set('date_of_birth', v)}
                    onBlur={() => blur('date_of_birth')} bad={!!showErr('date_of_birth')} />
                </Field>
              )}
            </Grid>
            {!m.photo_url && (
              <Field label="Profile photo" error={showErr('photo_data')}
                hint="Optional now. It appears on your membership card; you can also add it later from My Profile.">
                <div className="flex items-center gap-4">
                  {f.photo_data
                    ? <img src={f.photo_data} alt="Your chosen photo" className="h-16 w-16 rounded-full object-cover" />
                    : <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-gray-100 text-xl text-gray-400">+</span>}
                  <input type="file" accept="image/png,image/jpeg,image/webp"
                    onChange={e => pickPhoto(e.target.files?.[0])}
                    className="block w-full text-[13px] text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#0B6B4F] file:px-3 file:py-2 file:text-[13px] file:font-bold file:text-white" />
                </div>
              </Field>
            )}
          </Section>
        )}

        <Section title="Education and work">
          <Grid>
            {!has(m.education_level) && (
              <Field label="Highest level of education" req error={showErr('education_level')}>
                <Select value={f.education_level} onChange={v => set('education_level', v)} options={EDUCATION_LEVELS}
                  onBlur={() => blur('education_level')} bad={!!showErr('education_level')} />
              </Field>
            )}
            {has(m.current_position) ? (
              <div>
                <div className="text-[13px] font-bold text-[#24352D]">Current position</div>
                <div className="mt-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[14px] text-gray-700">{m.current_position}</div>
                <p className="mt-1.5 text-[12px] text-gray-500">From your membership application. Contact the committee if it has changed.</p>
              </div>
            ) : (
              <Field label="Current position" req error={showErr('current_position')}>
                <Select value={f.current_position} onChange={v => set('current_position', v)} options={POSITIONS}
                  onBlur={() => blur('current_position')} bad={!!showErr('current_position')} />
              </Field>
            )}
            {!has(m.current_position) && f.current_position === 'Other' && (
              <Field label="Please specify your position" req error={showErr('position_other')}>
                <Input value={f.position_other} onChange={v => set('position_other', v)} placeholder="Type your current position"
                  onBlur={() => blur('position_other')} bad={!!showErr('position_other')} />
              </Field>
            )}
            {needsOrganisation(position) && (
              <Field label={organisationLabel(position)} req={!organisationOptional(position)} error={showErr('organization_name')}
                hint={suggestsUniversity(position) ? 'Search by name or short name (e.g. KIU). Studying abroad? Just type it.' : undefined}>
                {suggestsUniversity(position) ? (
                  <Combo value={f.organization_name} options={PK_UNIVERSITY_OPTIONS} placeholder="Type your university…"
                    onChange={v => set('organization_name', v)}
                    onBlur={() => blur('organization_name')} bad={!!showErr('organization_name')} />
                ) : (
                  <Input value={f.organization_name} onChange={v => set('organization_name', v)} autoComplete="organization"
                    onBlur={() => blur('organization_name')} bad={!!showErr('organization_name')} />
                )}
              </Field>
            )}
            <Field label="Profession / field" req error={showErr('profession')}>
              <Combo value={f.profession} options={PROFESSIONS} placeholder="Type to search…"
                onChange={v => set('__profession', { profession: v, ...(v === 'Other' ? {} : { profession_other: '' }) })}
                onBlur={() => blur('profession')} bad={!!showErr('profession')} />
            </Field>
            {f.profession === 'Other' && (
              <Field label="Specify your profession" req error={showErr('profession_other')}>
                <Input value={f.profession_other} onChange={v => set('profession_other', v)} placeholder="Enter your profession"
                  onBlur={() => blur('profession_other')} bad={!!showErr('profession_other')} />
              </Field>
            )}
          </Grid>
        </Section>

        <Section title="Current address" desc="Where you live now. Your home Union Council and village in Roundu are already on record.">
          <AddressSelect f={f} set={set} blur={blur} showErr={showErr} Field={Field} Select={Select} Input={Input} />
        </Section>

        {msg && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] font-semibold text-red-800">{msg}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
          <button type="button" onClick={later}
            className="rounded-xl px-3 py-2.5 text-[13.5px] font-bold text-gray-600 underline-offset-4 hover:underline">
            Do this later
          </button>
          <button type="submit" disabled={busy}
            className="rounded-xl px-6 py-3 text-[14.5px] font-extrabold text-white shadow-sm disabled:opacity-60"
            style={{ background: '#0B6B4F' }}>
            {busy ? 'Saving…' : 'Save and continue'}
          </button>
        </div>
      </form>
    </main>
  );
}
