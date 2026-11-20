'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, CalendarDays, Flag, Users, History, Link2 } from 'lucide-react';
import { TASK_STATUS, TASK_TONE, PRIORITIES, TASK_CATEGORIES } from '@/lib/ucOffice';

/* Shared building blocks for the three UC dashboards — Admin → UC Management,
 * the coordinator's UC Office and the VFP's Village Office — so they look and
 * behave as one system. Forest green, white, gold; motion is short and
 * respects reduced-motion (MotionProvider). */

export const C = { deep: '#063D2B', green: '#0B6B4F', gold: '#C9A227', goldInk: '#7A5D10', line: '#E4E9E6', muted: '#5F6B65', soft: '#F5F8F6' };
export const fmtDate = (d) => (d ? new Date(String(d).length === 10 ? `${d}T00:00:00` : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const input = 'w-full rounded-xl border border-[#E4E9E6] bg-white px-3 py-2.5 text-[14px] outline-none transition focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/20';
export const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-bold transition disabled:opacity-50 disabled:cursor-not-allowed';
export const btnPrimary = `${btn} text-white bg-[#0B6B4F] hover:bg-[#095a42]`;
export const btnSoft = `${btn} bg-[#EEF3F0] text-[#063D2B] hover:bg-[#E2EBE6]`;
export const btnDanger = `${btn} bg-red-50 text-red-700 hover:bg-red-100`;

export function Skeleton({ className = '' }) { return <div className={`animate-pulse rounded-2xl bg-gray-100 ${className}`} />; }

export function Kpi({ label, value, hint, tone = C.green, icon: Icon }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className="rounded-2xl border border-[#E4E9E6] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_rgba(6,61,43,.35)]">
      <div className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-[.08em]" style={{ color: C.muted }}>
        {Icon && <Icon size={14} aria-hidden="true" style={{ color: tone }} />}{label}
      </div>
      <div className="mt-1.5 text-[1.75rem] font-black leading-none" style={{ color: C.deep }}>{value ?? '—'}</div>
      {hint && <div className="mt-1 text-[12px]" style={{ color: C.muted }}>{hint}</div>}
    </motion.div>
  );
}

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-[#E4E9E6] bg-white p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-[16px] font-black" style={{ color: C.deep }}>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Pill({ children, tone = C.green }) {
  return <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-bold whitespace-nowrap"
    style={{ background: `${tone}14`, color: tone, boxShadow: `inset 0 0 0 1px ${tone}33` }}>{children}</span>;
}

export function Empty({ children }) {
  return <p className="rounded-2xl border border-dashed border-[#D8E0DB] bg-[#FAFCFB] px-5 py-6 text-center text-[14px]" style={{ color: C.muted }}>{children}</p>;
}

export function Notice({ msg, tone = 'ok', onClose }) {
  if (!msg) return null;
  const t = tone === 'err' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-900';
  return (
    <div role={tone === 'err' ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13.5px] ${t}`}>
      <span>{msg}</span>
      {onClose && <button type="button" aria-label="Dismiss" onClick={onClose}><X size={15} /></button>}
    </div>
  );
}

/* Tabs that scroll sideways on a phone instead of wrapping into a wall. */
export function TabBar({ tabs, value, onChange, label = 'Sections' }) {
  const id = useId();
  return (
    <div role="tablist" aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {tabs.map(([k, l, count]) => {
        const on = k === value;
        return (
          <button key={k} type="button" role="tab" aria-selected={on} onClick={() => onChange(k)}
            className={`relative shrink-0 rounded-xl px-3.5 py-2 text-[13px] font-bold transition ${on ? 'text-white' : 'text-[#063D2B] hover:bg-[#EEF3F0]'}`}>
            {on && <motion.span layoutId={`tab-${id}`} className="absolute inset-0 rounded-xl bg-[#0B6B4F]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="relative">{l}{count ? <span className={`ml-1.5 rounded-full px-1.5 text-[11px] ${on ? 'bg-white/20' : 'bg-[#C9A227]/20 text-[#7A5D10]'}`}>{count}</span> : null}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Modal({ open, title, onClose, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    const t = setTimeout(() => ref.current?.querySelector('input, textarea, select, button')?.focus(), 30);
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 30, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 className="text-[17px] font-black" style={{ color: C.deep }}>{title}</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full hover:bg-gray-100"><X size={17} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Field({ label, hint, children }) {
  const id = useId();
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1 block text-[12.5px] font-bold" style={{ color: C.deep }}>{label}</span>
      {typeof children === 'function' ? children(id) : children}
      {hint && <span className="mt-1 block text-[11.5px]" style={{ color: C.muted }}>{hint}</span>}
    </label>
  );
}

/* Small bar list — "Education level: Bachelors 12". */
export function BarList({ rows = [], empty = 'No data yet.' }) {
  const max = Math.max(1, ...rows.map(r => r.n));
  if (!rows.length) return <p className="text-[13px]" style={{ color: C.muted }}>{empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map(r => (
        <li key={r.label} className="text-[13px]">
          <div className="flex justify-between gap-2"><span className="truncate">{r.label}</span><span className="font-bold">{r.n}</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]">
            <motion.div className="h-full rounded-full bg-[#0B6B4F]" initial={{ width: 0 }} animate={{ width: `${(r.n / max) * 100}%` }} transition={{ duration: 0.6 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* Monthly trend as columns. */
export function Trend({ points = [], label = 'Approved members per month' }) {
  const max = Math.max(1, ...points.map(p => p.count));
  return (
    <figure aria-label={label}>
      <div className="flex h-28 items-end gap-2">
        {points.map(p => (
          <div key={p.period} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[11px] font-bold" style={{ color: C.deep }}>{p.count}</span>
            <motion.div className="w-full rounded-t-lg bg-gradient-to-t from-[#0B6B4F] to-[#2E9A73]" style={{ minHeight: 3 }}
              initial={{ height: 0 }} animate={{ height: `${(p.count / max) * 88}px` }} transition={{ duration: 0.6 }} />
            <span className="text-[10.5px]" style={{ color: C.muted }}>{new Date(`${p.period}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 text-[11.5px]" style={{ color: C.muted }}>{label}</figcaption>
    </figure>
  );
}

export function Progress({ value }) {
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[#EEF3F0]" role="progressbar" aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full bg-gradient-to-r from-[#0B6B4F] to-[#C9A227]" initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ duration: 0.7 }} />
    </div>
  );
}

export function TaskStatus({ task }) {
  const s = task.effective_status || task.status;
  return <Pill tone={TASK_TONE[s]}>{TASK_STATUS[s]}</Pill>;
}

const PRIORITY_TONE = { low: '#6B7280', normal: '#0B6B4F', high: '#B45309', urgent: '#B91C1C' };

/* A task card. `actions` are the buttons this viewer may press for this task. */
export function TaskCard({ task, actions = [], onAction, onHistory, showVillage }) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-[#E4E9E6] bg-white p-4 transition hover:shadow-[0_10px_24px_-16px_rgba(6,61,43,.4)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <TaskStatus task={task} />
            <Pill tone={PRIORITY_TONE[task.priority]}><Flag size={11} className="mr-1" aria-hidden="true" />{PRIORITIES.find(p => p.key === task.priority)?.label}</Pill>
            <span className="text-[11.5px] font-semibold" style={{ color: C.muted }}>{task.category}</span>
          </div>
          <h3 className="mt-1.5 text-[15.5px] font-black" style={{ color: C.deep }}>{task.title}</h3>
        </div>
      </div>
      {task.description && <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-gray-700">{task.description}</p>}
      {task.deliverables && <p className="mt-1.5 text-[12.5px] text-gray-600"><strong>Deliverables:</strong> {task.deliverables}</p>}
      {task.checklist?.length > 0 && (
        <ul className="mt-1.5 list-inside list-disc text-[12.5px] text-gray-600">{task.checklist.map((c, i) => <li key={i}>{c.text}</li>)}</ul>
      )}
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px]" style={{ color: C.muted }}>
        <span className="inline-flex items-center gap-1"><CalendarDays size={13} aria-hidden="true" />Due {fmtDate(task.due_date)}</span>
        {showVillage && task.village_name && <span>{task.village_name}</span>}
        {task.assignees?.length > 0 && <span className="inline-flex items-center gap-1"><Users size={13} aria-hidden="true" />{task.assignees.map(a => a.name).join(', ')}</span>}
        {task.resource_url && <a href={task.resource_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-[#0B6B4F] hover:underline"><Link2 size={13} aria-hidden="true" />Resources</a>}
      </div>
      {(actions.length > 0 || onHistory) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map(a => (
            <button key={a.key} type="button" onClick={() => onAction(task, a.key)}
              className={a.tone === 'danger' ? btnDanger : a.tone === 'primary' ? btnPrimary : btnSoft}>{a.label}</button>
          ))}
          {onHistory && <button type="button" onClick={() => onHistory(task)} className={btnSoft}><History size={14} aria-hidden="true" />History</button>}
        </div>
      )}
    </motion.li>
  );
}

/* Note + evidence link for start/progress/submit/return/approve/cancel. */
export function TaskActionDialog({ state, onClose, onSubmit }) {
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setNote(''); setLink(''); }, [state]);
  if (!state) return <Modal open={false} onClose={onClose} />;
  const titles = { start: 'Start task', progress: 'Record progress', submit: 'Submit for review', approve: 'Approve as completed', return: 'Return for revision', cancel: 'Cancel task', reopen: 'Reopen task' };
  const needsNote = ['return', 'cancel', 'progress'].includes(state.action);
  const allowLink = ['progress', 'submit'].includes(state.action);
  return (
    <Modal open={!!state} title={`${titles[state.action]} — ${state.task.title}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label={needsNote ? 'Note (required)' : 'Note'} hint={state.action === 'submit' ? 'What was done? Your reviewer reads this.' : undefined}>
          {(id) => <textarea id={id} rows={4} className={input} value={note} onChange={e => setNote(e.target.value)} maxLength={3000} />}
        </Field>
        {allowLink && (
          <Field label="Evidence link (optional)" hint="A shared photo album, document or sheet — must start with https://">
            {(id) => <input id={id} className={input} value={link} onChange={e => setLink(e.target.value)} placeholder="https://" />}
          </Field>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btnSoft} onClick={onClose}>Cancel</button>
          <button type="button" className={['return', 'cancel'].includes(state.action) ? btnDanger : btnPrimary} disabled={busy || (needsNote && !note.trim())}
            onClick={async () => { setBusy(true); await onSubmit({ note, evidence_url: link.trim() || null }); setBusy(false); }}>
            {busy ? 'Saving…' : titles[state.action]}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function TaskHistory({ updates }) {
  if (!updates) return <Skeleton className="h-24" />;
  if (!updates.length) return <Empty>No updates yet.</Empty>;
  return (
    <ol className="relative ml-2 border-l-2 border-[#E4E9E6] pl-5">
      {updates.map(u => (
        <li key={u.id} className="relative mb-4 last:mb-0">
          <span aria-hidden="true" className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-[#C9A227] bg-white" />
          <div className="text-[12px]" style={{ color: C.muted }}>{fmtDate(u.created_at)} · {u.actor_name}</div>
          <div className="text-[13.5px] font-bold" style={{ color: C.deep }}>{u.kind.charAt(0).toUpperCase() + u.kind.slice(1)} → {TASK_STATUS[u.status_after] || u.status_after}</div>
          {u.note && <p className="mt-0.5 whitespace-pre-line text-[13px] text-gray-700">{u.note}</p>}
          {u.evidence_url && <a href={u.evidence_url} target="_blank" rel="noopener noreferrer" className="text-[12.5px] font-bold text-[#0B6B4F] hover:underline">Evidence ↗</a>}
        </li>
      ))}
    </ol>
  );
}

/* Create-task form. `targets` is [{ value, label }] — coordinators or villages. */
export function TaskForm({ targets, targetLabel, extraTarget, onSubmit, onCancel }) {
  const [f, setF] = useState({ title: '', description: '', category: TASK_CATEGORIES[0], priority: 'normal', start_date: '', due_date: '', deliverables: '', checklist: '', resource_url: '', target: extraTarget?.value || targets.find(t => !t.disabled)?.value || '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF(s => ({ ...s, [k]: e.target.value }));
  return (
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSubmit(f); setBusy(false); }}>
      <Field label={targetLabel}>
        {(id) => (
          <select id={id} className={input} value={f.target} onChange={set('target')} required>
            {extraTarget && <option value={extraTarget.value}>{extraTarget.label}</option>}
            {targets.map(t => <option key={t.value} value={t.value} disabled={t.disabled}>{t.label}</option>)}
          </select>
        )}
      </Field>
      <Field label="Task title">{(id) => <input id={id} className={input} value={f.title} onChange={set('title')} maxLength={160} required />}</Field>
      <Field label="Instructions">{(id) => <textarea id={id} rows={3} className={input} value={f.description} onChange={set('description')} maxLength={4000} />}</Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category">{(id) => <select id={id} className={input} value={f.category} onChange={set('category')}>{TASK_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>}</Field>
        <Field label="Priority">{(id) => <select id={id} className={input} value={f.priority} onChange={set('priority')}>{PRIORITIES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}</select>}</Field>
        <Field label="Start date">{(id) => <input id={id} type="date" className={input} value={f.start_date} onChange={set('start_date')} />}</Field>
        <Field label="Due date">{(id) => <input id={id} type="date" className={input} value={f.due_date} onChange={set('due_date')} required />}</Field>
      </div>
      <Field label="Expected deliverables">{(id) => <textarea id={id} rows={2} className={input} value={f.deliverables} onChange={set('deliverables')} maxLength={2000} />}</Field>
      <Field label="Checklist (optional)" hint="One item per line.">{(id) => <textarea id={id} rows={2} className={input} value={f.checklist} onChange={set('checklist')} />}</Field>
      <Field label="Supporting document link (optional)" hint="A shared document or folder — https:// only.">{(id) => <input id={id} className={input} value={f.resource_url} onChange={set('resource_url')} placeholder="https://" />}</Field>
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && <button type="button" className={btnSoft} onClick={onCancel}>Cancel</button>}
        <button type="submit" className={btnPrimary} disabled={busy || !f.target}>{busy ? 'Assigning…' : 'Assign task'}</button>
      </div>
    </form>
  );
}

export function downloadCsv(name, csv) {
  const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Avatar({ name, src, size = 40 }) {
  const ini = String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  return src
    ? <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full text-[13px] font-black text-white" style={{ width: size, height: size, background: `linear-gradient(140deg, ${C.green}, ${C.deep})` }}>{ini}</span>;
}

/* Premium header used by both offices. */
export function OfficeHeader({ eyebrow, title, subtitle, person, right }) {
  return (
    <header className="relative overflow-hidden rounded-3xl p-5 text-white sm:p-7" style={{ background: `linear-gradient(135deg, ${C.deep}, #0E5A41 60%, #0B6B4F)` }}>
      <div aria-hidden="true" className="absolute inset-0 opacity-[.08]" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, #fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
      <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#C9A227]/20 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {person && <Avatar name={person.name} src={person.photo} size={56} />}
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[.24em] text-[#E8C976]">{eyebrow}</div>
            <h1 className="mt-1 text-[1.45rem] font-black leading-tight sm:text-[1.8rem]">{title}</h1>
            {subtitle && <p className="mt-1 text-[13.5px] text-white/80">{subtitle}</p>}
          </div>
        </div>
        {right}
      </div>
    </header>
  );
}

/* A styled replacement for window.prompt: `const [ui, ask] = useAsk();`
   then `const note = await ask('Title', { required: true })` → string | null. */
export function useAsk() {
  const [st, setSt] = useState(null);
  const [val, setVal] = useState('');
  const ask = (title, { required = false, label = 'Note', placeholder = '' } = {}) => new Promise((resolve) => {
    setVal(''); setSt({ title, required, label, placeholder, resolve });
  });
  const close = (v) => { st?.resolve(v); setSt(null); };
  const ui = (
    <Modal open={!!st} title={st?.title || ''} onClose={() => close(null)}>
      {st && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!st.required || val.trim()) close(val.trim()); }}>
          <Field label={st.required ? `${st.label} (required)` : `${st.label} (optional)`}>
            {(id) => <textarea id={id} rows={3} className={input} value={val} onChange={e => setVal(e.target.value)} placeholder={st.placeholder} maxLength={1000} />}
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className={btnSoft} onClick={() => close(null)}>Cancel</button>
            <button type="submit" className={btnPrimary} disabled={st.required && !val.trim()}>Confirm</button>
          </div>
        </form>
      )}
    </Modal>
  );
  return [ui, ask];
}
