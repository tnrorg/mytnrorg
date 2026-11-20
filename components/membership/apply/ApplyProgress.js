'use client';
import { motion } from 'framer-motion';
import { Check, Lock } from 'lucide-react';

/* ── Progress for the seven-step application ─────────────────────────────────
 *
 * Three shapes, one source of truth:
 *   • phones   — "Step 2 of 7 · Personal Information", a progress bar, "Next: …"
 *                (seven names never squeezed into one narrow row)
 *   • tablets  — a horizontal stepper with numbered dots and connecting lines
 *   • desktop  — a vertical list in the left sidebar
 *
 * A step shows a tick ONLY when it is behind the applicant AND its required
 * answers validate (`isComplete`). Moving past a step is not the same as
 * finishing it. Steps ahead stay locked until the one before validates;
 * finished ones can be jumped back to.
 */
const pctOf = (steps, current, isComplete) => {
  const real = steps.length - 1;                     // Review is not a data step
  const done = steps.slice(0, real).filter((s, i) => i < current && isComplete(s.key)).length;
  return Math.round((done / real) * 100);
};

function useStates(steps, current, isComplete) {
  return steps.map((s, i) => {
    const done = i < current && isComplete(s.key);
    const active = i === current;
    const reachable = i <= current || done;
    return { ...s, i, done, active, reachable };
  });
}

const spring = { type: 'spring', stiffness: 220, damping: 30 };

/** Phones: compact header with a bar. */
export function ProgressCompact({ steps, current, isComplete }) {
  const pct = pctOf(steps, current, isComplete);
  const next = steps[current + 1];
  return (
    <div className="md:hidden">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[12px] font-bold uppercase tracking-[.14em] text-[#8A6A12]">
          Step {current + 1} of {steps.length}
        </p>
        <p className="text-[12px] font-bold tabular-nums text-[#0B6B4F]">{pct}% complete</p>
      </div>
      <p className="mt-1 text-[18px] font-black leading-tight text-[#063D2B]">{steps[current].title}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#0B6B4F]/10" aria-hidden="true">
        <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg,#0B6B4F,#2E8B62)' }}
          initial={false} animate={{ width: `${Math.max(4, ((current + 1) / steps.length) * 100)}%` }} transition={spring} />
      </div>
      {next && <p className="mt-2 text-[12.5px] text-gray-500">Next: <span className="font-semibold text-gray-700">{next.title}</span></p>}
    </div>
  );
}

/** Tablets: horizontal stepper. */
export function ProgressHorizontal({ steps, current, isComplete, onJump }) {
  const st = useStates(steps, current, isComplete);
  return (
    <nav aria-label="Application progress" className="hidden md:block lg:hidden">
      <ol className="flex items-start">
        {st.map((s, idx) => (
          <li key={s.key} className="relative flex flex-1 flex-col items-center text-center">
            {idx > 0 && (
              /* From the previous dot's edge to this dot's edge. */
              <span aria-hidden="true" className="absolute top-[15px] h-[3px] overflow-hidden rounded-full bg-gray-200"
                style={{ left: 'calc(-50% + 20px)', right: 'calc(50% + 20px)' }}>
                <motion.span className="block h-full rounded-full bg-[#0B6B4F]" initial={false}
                  animate={{ width: idx <= current ? '100%' : '0%' }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }} />
              </span>
            )}
            <StepDot s={s} onJump={onJump} />
            <span className={`mt-2 px-1 text-[11.5px] font-bold leading-tight ${s.active ? 'text-[#063D2B]' : s.done ? 'text-[#0B6B4F]' : 'text-gray-500'}`}>
              {s.title}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Desktop: vertical list in the sidebar. */
export function ProgressSidebar({ steps, current, isComplete, onJump }) {
  const st = useStates(steps, current, isComplete);
  const pct = pctOf(steps, current, isComplete);
  return (
    <nav aria-label="Application progress">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] font-black uppercase tracking-[.16em] text-[#8A6A12]">Your progress</span>
        <span className="text-[13px] font-black tabular-nums text-[#0B6B4F]">{pct}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#0B6B4F]/10" aria-hidden="true">
        <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg,#0B6B4F,#2E8B62)' }}
          initial={false} animate={{ width: `${Math.max(3, pct)}%` }} transition={spring} />
      </div>
      <ol className="mt-5">
        {st.map((s, idx) => (
          <li key={s.key} className="relative pb-1">
            {idx < st.length - 1 && (
              <span aria-hidden="true" className="absolute left-[15px] top-9 h-[calc(100%-28px)] w-[2px] overflow-hidden rounded-full bg-gray-200">
                <motion.span className="block w-full rounded-full bg-[#0B6B4F]" initial={false}
                  animate={{ height: idx < current ? '100%' : '0%' }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }} />
              </span>
            )}
            <button type="button" disabled={!s.reachable} onClick={() => s.reachable && onJump(s.i)}
              aria-current={s.active ? 'step' : undefined}
              className={`group flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left transition-colors
                ${s.active ? '' : s.reachable ? 'hover:bg-[#0B6B4F]/[.04]' : 'cursor-not-allowed'}
                focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B6B4F]/15`}>
              <StepDot s={s} asSpan />
              <span className="min-w-0">
                <span className={`block text-[13.5px] font-bold leading-tight ${s.active ? 'text-[#063D2B]' : s.done ? 'text-[#24352D]' : 'text-gray-500'}`}>
                  {s.title}
                </span>
                <span className="block text-[11.5px] text-gray-500">
                  {s.active ? 'In progress' : s.done ? 'Completed' : s.reachable ? 'Not finished' : 'Locked'}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">Step {current + 1} of {steps.length}: {steps[current]?.title}</p>
    </nav>
  );
}

function StepDot({ s, onJump, asSpan }) {
  const dot = (
    <motion.span initial={false}
      animate={{ backgroundColor: s.done ? '#0B6B4F' : s.active ? '#FFFFFF' : '#FFFFFF',
        borderColor: s.done || s.active ? '#0B6B4F' : '#E5E7EB', scale: s.active ? 1.06 : 1 }}
      transition={{ duration: 0.22 }}
      className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-[12.5px] font-black
        ${s.done ? 'text-white' : s.active ? 'text-[#0B6B4F]' : 'text-gray-500'}`}
      style={s.active ? { boxShadow: '0 0 0 5px rgba(11,107,79,.12)' } : undefined}>
      {s.done ? (
        <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.2 }}>
          <Check size={15} strokeWidth={3.2} aria-hidden="true" />
        </motion.span>
      ) : !s.reachable ? <Lock size={12} strokeWidth={2.6} aria-hidden="true" /> : s.i + 1}
    </motion.span>
  );
  if (asSpan) return dot;
  return (
    <button type="button" disabled={!s.reachable} onClick={() => s.reachable && onJump(s.i)}
      aria-current={s.active ? 'step' : undefined}
      aria-label={`${s.title}${s.done ? ', completed' : s.active ? ', current step' : !s.reachable ? ', locked' : ''}`}
      className={`rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B6B4F]/20 ${s.reachable ? '' : 'cursor-not-allowed'}`}>
      {dot}
    </button>
  );
}
