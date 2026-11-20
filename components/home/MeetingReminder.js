'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Video, Clock, ArrowRight } from 'lucide-react';
import { useMemberSession } from '@/components/site/memberSession';
import { COLORS, FONT } from '@/lib/design/tokens';
import { fmtMeetingTime } from '@/lib/meetings';
import { meetingHref, durationText, startsIn, reminderKey } from '@/lib/meetingsPublic';

/* Virtual Hall reminder — a small pop-up card on the home page.
 *
 * Not a page section: one card that slides up in the corner a moment after
 * the page has settled, for the next (or live) meeting. Clicking it takes a
 * signed-in member to My Meetings and anyone else to sign in first, then back
 * to My Meetings. The full list lives in the Feed.
 *
 * Closing it is remembered in this browser for THAT meeting, so it does not
 * nag on every visit — but when the same meeting goes live, the "Live now"
 * reminder appears once more (see reminderKey).
 *
 * Non-modal: it never takes focus or blocks the page, and it hides while the
 * mobile menu or account sheet is open (globals.css, .tnr-vh-pop).
 */
const STORE = 'tnr_vh_reminder_closed';
const DELAY_MS = 2500;   // after the hero and first paint, never competing with them

const readClosed = () => {
  try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; }
};
const saveClosed = (key) => {
  try {
    const list = [key, ...readClosed().filter(k => k !== key)].slice(0, 30);
    localStorage.setItem(STORE, JSON.stringify(list));
  } catch { /* storage blocked: it just shows again next visit */ }
};

export default function MeetingReminder({ delay = DELAY_MS }) {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(false);
  const me = useMemberSession();
  const href = meetingHref(!!me);

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      fetch('/api/public/meetings', { cache: 'no-store' })
        .then(r => r.json())
        .then(j => {
          if (!live) return;
          const closed = readClosed();
          const rows = (j?.ok ? j.meetings || [] : []);
          const next = rows.filter(m => !closed.includes(reminderKey(m)));
          setList({ next: next[0] || null, more: Math.max(0, rows.length - 1) });
          setOpen(!!next[0]);
        })
        .catch(() => {});
    }, delay);
    return () => { live = false; clearTimeout(t); };
  }, [delay]);

  const m = list?.next;
  const close = () => { if (m) saveClosed(reminderKey(m)); setOpen(false); };
  const isLive = m?.status === 'live';

  return (
    <AnimatePresence>
      {open && m && (
        <motion.aside
          key={m.id}
          role="region" aria-label="Meeting reminder" aria-live="polite"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="tnr-vh-pop fixed z-[58] left-3 right-3 sm:left-6 sm:right-auto sm:w-[360px]
            overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_18px_50px_-12px_rgba(6,45,33,.35)]"
          style={FONT}>
          {/* Thin accent along the top: red while live, gold otherwise. */}
          <div aria-hidden="true" className="h-1" style={{ background: isLive ? '#DC2626' : `linear-gradient(90deg, ${COLORS.gold500}, ${COLORS.gold400})` }} />
          <div className="relative p-4 pr-11">
            <button type="button" onClick={close} aria-label="Close meeting reminder"
              className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full text-gray-500
                hover:bg-gray-100 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#176B49]">
              <X size={16} aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.14em]">
              <span className="inline-flex items-center gap-1.5" style={{ color: COLORS.green700 }}>
                <Video size={13} aria-hidden="true" /> Virtual Hall
              </span>
              <span className={`rounded-full px-2 py-0.5 tracking-wide ${isLive ? 'bg-red-50 text-red-700' : ''}`}
                style={isLive ? undefined : { background: 'rgba(200,154,43,.12)', color: COLORS.goldInk }}>
                {isLive && <span aria-hidden="true" className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-red-600 align-middle" />}
                {startsIn(m)}
              </span>
            </div>

            <a href={href} className="group mt-2 block focus:outline-none">
              <p className="text-[11.5px] font-bold uppercase tracking-wide text-gray-500">{m.type}</p>
              <h2 className="mt-0.5 line-clamp-2 text-[16px] font-black leading-snug group-hover:underline" style={{ color: COLORS.green900 }}>
                {m.title}
              </h2>
              <p className="mt-1.5 flex items-start gap-1.5 text-[12.5px] text-gray-600">
                <Clock size={13} className="mt-[2px] shrink-0" aria-hidden="true" />
                <span>{fmtMeetingTime(m.scheduled_at)} · {durationText(m.duration_minutes)}</span>
              </p>
            </a>

            <div className="mt-3 flex items-center gap-3">
              <a href={href}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-bold text-white
                  transition-transform hover:-translate-y-px"
                style={{ background: `linear-gradient(135deg, ${COLORS.green700}, ${COLORS.green900})` }}>
                {me ? (isLive ? 'Join from My Meetings' : 'Open My Meetings') : 'Sign in to join'}
                <ArrowRight size={14} aria-hidden="true" />
              </a>
              {list.more > 0 && (
                <a href="/feed" className="text-[12.5px] font-bold hover:underline" style={{ color: COLORS.green700 }}>
                  +{list.more} more
                </a>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
