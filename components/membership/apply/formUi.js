'use client';
import { createContext, useContext, useId } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import Combobox from '@/components/ui/Combobox';

/* ── Form building blocks for the membership application ──────────────────────
 *
 * Every control is tied to its label. <Field> creates an id and shares it via
 * context; Input/Select/Textarea/Combo pick it up for `id`, `aria-invalid` and
 * `aria-describedby`. The old form had labels with no `htmlFor`, so a screen
 * reader read "edit text, blank" for every box and tapping a label did nothing.
 *
 * The API (`<Field label req error>` wrapping `<Input value onChange …>`) is
 * the same the address component already receives, so AddressSelect works
 * unchanged and gets the accessibility for free.
 */
export const C = { deep: '#063D2B', green: '#0B6B4F', gold: '#C89A2B', ink: '#15231D' };

const FieldCtx = createContext(null);
export const useFieldIds = () => useContext(FieldCtx) || {};

/** A labelled control. `group` is for a row of buttons (chips): the wrapper
 *  becomes role="group" named by the label, since there is no single input
 *  for a <label for> to point at. */
export function Field({ label, req, error, hint, group, children, className = '' }) {
  const uid = useId();
  const id = `f${uid.replace(/:/g, '')}`;
  const errId = `${id}-err`, hintId = `${id}-hint`;
  const describedBy = [hint && hintId, error && errId].filter(Boolean).join(' ') || undefined;
  const labelEl = (
    <span className="flex items-baseline gap-1 text-[13px] font-bold text-[#24352D]">
      {label}
      {req
        ? <span className="text-[#B42318]" aria-hidden="true">*</span>
        : <span className="text-[11.5px] font-medium text-gray-500">(optional)</span>}
    </span>
  );
  return (
    <FieldCtx.Provider value={{ id, describedBy, invalid: !!error, required: !!req }}>
      <div data-invalid={error ? 'true' : undefined} className={className}
        {...(group ? { role: 'group', 'aria-labelledby': `${id}-lbl`, 'aria-describedby': describedBy } : {})}>
        {group
          ? <div id={`${id}-lbl`} className="mb-2">{labelEl}</div>
          : <label htmlFor={id} className="mb-1.5 block">{labelEl}</label>}
        {children}
        {hint && <p id={hintId} className="mt-1.5 text-[12px] leading-snug text-gray-500">{hint}</p>}
        {error && (
          <p id={errId} className="tnr-field-err mt-1.5 flex items-start gap-1.5 text-[12.5px] font-semibold text-[#B42318]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mt-[1px] shrink-0">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
              <path d="M12 7v6M12 16.5v.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            {error}
          </p>
        )}
      </div>
    </FieldCtx.Provider>
  );
}

/* 16px on phones: iOS Safari zooms the whole page when a focused input is
   smaller, which on a seven-step form makes the layout jump on every tap. */
const base = 'w-full rounded-xl border bg-white px-3.5 text-[16px] sm:text-[14.5px] text-[#15231D] outline-none ' +
  'placeholder:text-gray-400 transition-[border-color,box-shadow,background-color] duration-200 ';
export const ring = (bad) => base + (bad
  ? 'border-[#E5A29B] bg-[#FFF7F6] focus:border-[#B42318] focus:ring-4 focus:ring-[#B42318]/10'
  : 'border-gray-200 hover:border-gray-300 focus:border-[#0B6B4F] focus:ring-4 focus:ring-[#0B6B4F]/10');

export function Input({ value, onChange, onBlur, bad, type = 'text', placeholder, min, max, maxLength, autoComplete, inputMode }) {
  const { id, describedBy, invalid, required } = useFieldIds();
  return (
    <input id={id} type={type} value={value ?? ''} placeholder={placeholder} onBlur={onBlur}
      min={min} max={max} maxLength={maxLength} autoComplete={autoComplete} inputMode={inputMode}
      aria-invalid={invalid || bad || undefined} aria-describedby={describedBy} aria-required={required || undefined}
      onChange={e => onChange(e.target.value)} className={`${ring(bad)} h-12`} />
  );
}

export function Textarea({ value, onChange, onBlur, bad, rows = 4, maxLength, placeholder }) {
  const { id, describedBy, invalid } = useFieldIds();
  const len = (value || '').length;
  return (
    <div>
      <textarea id={id} rows={rows} value={value ?? ''} onBlur={onBlur} maxLength={maxLength} placeholder={placeholder}
        aria-invalid={invalid || bad || undefined} aria-describedby={describedBy}
        onChange={e => onChange(e.target.value)} className={`${ring(bad)} min-h-[7rem] py-3 leading-relaxed`} />
      {maxLength && (
        <div className="mt-1 text-right text-[11.5px] tabular-nums text-gray-500" aria-hidden="true">{len}/{maxLength}</div>
      )}
    </div>
  );
}

export function Select({ value, onChange, onBlur, bad, options, placeholder = 'Select…', disabled }) {
  const { id, describedBy, invalid, required } = useFieldIds();
  return (
    <div className="relative">
      <select id={id} value={value ?? ''} onBlur={onBlur} disabled={disabled}
        aria-invalid={invalid || bad || undefined} aria-describedby={describedBy} aria-required={required || undefined}
        onChange={e => onChange(e.target.value)}
        className={`${ring(bad)} h-12 appearance-none pr-10 ${disabled ? 'cursor-not-allowed bg-gray-50 text-gray-400' : 'cursor-pointer'}`}>
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400">
        <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
  );
}

/* Searchable single-select. A real DOM list, not <datalist>, which iOS Safari
   pushes into the keyboard bar instead of showing. The validator still
   rejects anything off the list. */
export function Combo({ value, onChange, onBlur, bad, options, placeholder }) {
  const { id } = useFieldIds();
  return <Combobox value={value} onChange={onChange} onBlur={onBlur} bad={bad}
    options={options} id={id} placeholder={placeholder} />;
}

/** One choice in a row of options. Single-select rows pass `radio`. */
export function Chip({ on, onClick, children, radio }) {
  return (
    <button type="button" onClick={onClick}
      {...(radio ? { role: 'radio', 'aria-checked': on } : { 'aria-pressed': on })}
      className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-[14px] font-semibold
        transition-[background-color,border-color,color,box-shadow] duration-200 active:scale-[.98]
        focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B6B4F]/20
        ${on ? 'border-[#0B6B4F] bg-[#0B6B4F] text-white shadow-[0_6px_16px_-10px_rgba(6,61,43,.8)]'
          : 'border-gray-200 bg-white text-[#2D3B34] hover:border-[#0B6B4F]/50 hover:bg-[#0B6B4F]/[.03]'}`}>
      {on && (
        <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.18 }} aria-hidden="true">
          <Check size={15} strokeWidth={3} />
        </motion.span>
      )}
      {children}
    </button>
  );
}

/** A labelled card section inside a step. */
export function Section({ title, desc, children }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-[0_1px_2px_rgba(6,45,33,.04),0_10px_30px_-18px_rgba(6,45,33,.25)] sm:p-6">
      {title && (
        <header className="mb-5">
          <h3 className="text-[15px] font-black text-[#063D2B]">{title}</h3>
          {desc && <p className="mt-1 text-[13px] leading-relaxed text-gray-500">{desc}</p>}
        </header>
      )}
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export const Grid = ({ children, cols = 2 }) => (
  <div className={`grid gap-5 ${cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>{children}</div>
);
