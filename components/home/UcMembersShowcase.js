'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Briefcase, ChevronLeft, ChevronRight, GraduationCap, IdCard, MapPin, Users } from 'lucide-react';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import { executiveHref } from '@/components/site/ExecutiveCard';
import { academicTitle } from '@/lib/membership/options';

/* ── Union Council Members — premium horizontal cards ──────────────────────
 *
 * Same data as before (useLeadership → ucMembers, from /api/public/leadership)
 * and the same profile link (executiveHref → /council/<slug>); only the
 * presentation changed. Each card: circular portrait on the left, name with
 * the verified badge, designation and details on the right, and a layered
 * dark-green strip with the Union Council and "View Profile".
 *
 * MOTION, kept to transform and opacity so it stays on the compositor:
 *   - reveal: cards come in one by one (160ms apart) as they reach the
 *     viewport — card rises and settles, then the portrait pops, the name,
 *     designation and details rise, and the green strip slides in;
 *   - hover (mouse only): lift 7px, scale 1.015, deeper shadow, gold border,
 *     and a ≤2.5° tilt that follows the pointer — written to motion values,
 *     so moving the mouse never re-renders React;
 *   - touch devices: no tilt, no hover-only effects; reveal, swipe and press
 *     animations remain;
 *   - prefers-reduced-motion: MotionProvider (reducedMotion="user") strips the
 *     transforms and the CSS keyframes are switched off in globals.css.
 *
 * Home page: 2 cards per page on desktop, 1 on mobile/tablet; previous/next,
 * swipe and arrow keys move between pages. No autoplay.
 */

/* Cards per page on the home page: 2 side by side on desktop, 1 on mobile and
   tablet. The /about/uc-members directory still lists everyone in a grid. */
const DESKTOP_MQ = '(min-width: 1024px)';
function usePerPage() {
  const read = () => (typeof window !== 'undefined' && window.matchMedia?.(DESKTOP_MQ).matches ? 2 : 1);
  const [n, setN] = useState(read);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(DESKTOP_MQ);
    const set = () => setN(mq.matches ? 2 : 1);
    set();
    mq.addEventListener?.('change', set);
    return () => mq.removeEventListener?.('change', set);
  }, []);
  return n;
}
const MAX_DOTS = 8;                    // more pages than this → "3 / 12" counter instead of dots
const C = { deep: '#063D2B', green: '#0B6B4F', gold: '#C9A227', goldLt: '#E8C976', ink: '#15231D' };
const EASE = [0.22, 1, 0.36, 1];
const FOCUS_DEFAULT = '50% 20%';      // same face-safe crop as LeadershipCard

/* ── One-by-one reveal ────────────────────────────────────────────────────
 * Each card watches its own visibility. When it scrolls into view it asks the
 * grid's queue for a start time; the queue hands out slots GAP seconds apart,
 * so cards always come in one after another — whether the whole grid is on
 * screen at once (desktop) or rows arrive as you scroll (mobile). A card that
 * enters long after the previous one starts straight away. */
const GAP = 0.16;
const RevealQueue = createContext(null);
function useRevealQueue() {
  const next = useRef(0);
  return useCallback(() => {
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const start = Math.max(now, next.current);
    next.current = start + GAP;
    return start - now;
  }, []);
}

const CARD = {
  hidden: { opacity: 0, y: 36, scale: 0.94 },
  show: (d = 0) => ({
    opacity: 1, y: 0, scale: 1,
    transition: {
      type: 'spring', stiffness: 160, damping: 20, mass: 0.9, delay: d,
      opacity: { duration: 0.35, ease: 'easeOut', delay: d },
      delayChildren: d + 0.12, staggerChildren: 0.07,
    },
  }),
};
const POP = {
  hidden: { opacity: 0, scale: 0.6, rotate: -14 },
  show: { opacity: 1, scale: 1, rotate: 0, transition: { type: 'spring', stiffness: 260, damping: 17 } },
};
const RISE = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};
const SLIDE = {
  hidden: { opacity: 0, x: 70 },
  show: { opacity: 1, x: 0, transition: { duration: 0.6, ease: EASE } },
};

const initials = (m) => String(m?.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

/** Fine pointer + hover capable + motion allowed → tilt. Read once on mount. */
function useCanTilt() {
  const reduce = useReducedMotion();
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const set = () => setOk(mq.matches && !reduce);
    set();
    mq.addEventListener?.('change', set);
    return () => mq.removeEventListener?.('change', set);
  }, [reduce]);
  return ok;
}

function Portrait({ member, priority }) {
  const [failed, setFailed] = useState(false);
  const src = member.photo_url || `/executive/${member.slug}.jpg`;
  return (
    <div className="tnr-ucm-portrait relative shrink-0">
      {/* Soft glow, only visible on hover */}
      <span aria-hidden="true" className="tnr-ucm-glow pointer-events-none absolute -inset-3 rounded-full" />
      {/* Gold ring — a conic gradient that turns slowly while the card is hovered */}
      <span aria-hidden="true" className="tnr-ucm-ring absolute inset-0 rounded-full" />
      <div className="tnr-ucm-photo absolute inset-[4px] overflow-hidden rounded-full bg-[#F3EEDC]">
        {failed ? (
          <span className="grid h-full w-full place-items-center text-[26px] font-black text-white"
            style={{ background: `linear-gradient(140deg, ${C.green}, ${C.deep})` }}>{initials(member)}</span>
        ) : (
          <Image src={src} alt={member.name || 'Union Council Coordinator'} fill sizes="(max-width: 639px) 92px, 132px"
            priority={priority} onError={() => setFailed(true)}
            className="tnr-ucm-img object-cover" style={{ objectPosition: member.photo_position || FOCUS_DEFAULT }} />
        )}
      </div>
    </div>
  );
}

export function UcMemberCard({ member, index = 0, tilt = false, priority = false }) {
  const href = executiveHref(member);
  const place = String(member.affiliation || member.organisation || '').trim();
  /* The office is Union Council COORDINATOR. Older rows were saved with the
     roster's name ("Union Council Member"); that wording is replaced by the
     office title, while any other designation an admin typed is kept. */
  const stored = String(member.designation || '').trim();
  const designation = !stored || /\bmembers?\b/i.test(stored) ? 'Union Council Coordinator' : stored;
  /* Degree and field of study, as on the other leadership rosters
     ("BS Software Engineering", "MPhil Chemistry"), then the profession. */
  const degree = academicTitle(member.qualification, member.field);
  const details = [
    degree && { icon: GraduationCap, text: degree, label: 'Degree and field of study' },
    member.profession && member.profession !== degree && { icon: Briefcase, text: member.profession, label: 'Profession' },
    member.membership_id && { icon: IdCard, text: `Member No: ${member.membership_id}`, label: 'Membership number' },
  ].filter(Boolean);

  // Pointer tilt — motion values + springs, no React state, no re-renders.
  const ref = useRef(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rx = useSpring(useTransform(py, [-0.5, 0.5], [2.5, -2.5]), { stiffness: 220, damping: 22 });
  const ry = useSpring(useTransform(px, [-0.5, 0.5], [-2.5, 2.5]), { stiffness: 220, damping: 22 });
  const onMove = useCallback((e) => {
    if (!tilt || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  }, [tilt, px, py]);
  const onLeave = useCallback(() => { px.set(0); py.set(0); }, [px, py]);

  // One-by-one reveal: wait until this card is on screen, then take a slot.
  const slot = useContext(RevealQueue);
  const liRef = useRef(null);
  const inView = useInView(liRef, { once: true, amount: 0.25 });
  const [delay, setDelay] = useState(null);
  useEffect(() => {
    if (inView && delay === null) setDelay(slot ? slot() : index * GAP);
  }, [inView, delay, slot, index]);

  return (
    <motion.li
      ref={liRef}
      variants={CARD} custom={delay ?? 0}
      initial="hidden" animate={delay === null ? 'hidden' : 'show'}
      className="list-none [perspective:1200px]">
      <motion.article
        ref={ref}
        onPointerMove={onMove} onPointerLeave={onLeave}
        style={tilt ? { rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' } : undefined}
        whileHover={{ y: -7, scale: 1.015, transition: { type: 'spring', stiffness: 300, damping: 24 } }}
        className="tnr-ucm-card group relative h-full overflow-hidden rounded-[22px] border will-change-transform"
        aria-labelledby={`ucm-${member.slug}`}>
        {/* Cream gradient that warms on hover (cross-faded, not repainted) */}
        <span aria-hidden="true" className="tnr-ucm-bg absolute inset-0" />
        <span aria-hidden="true" className="tnr-ucm-bg-hover absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        {/* Gold corner sweep, top right */}
        <svg aria-hidden="true" viewBox="0 0 120 80" className="tnr-ucm-corner pointer-events-none absolute right-0 top-0 h-[78px] w-[118px]">
          <defs><linearGradient id={`g-${member.slug}`} x1="0" x2="1"><stop offset="0" stopColor={C.goldLt} stopOpacity="0" /><stop offset="1" stopColor={C.goldLt} stopOpacity="0.85" /></linearGradient></defs>
          <path d="M20 0 C70 6 104 30 120 76 L120 0 Z" fill={`url(#g-${member.slug})`} />
        </svg>

        <div className="relative flex min-h-[176px] sm:min-h-[196px]">
          {/* Portrait */}
          <div className="relative z-20 shrink-0 pl-4 pt-4 sm:absolute sm:left-5 sm:top-1/2 sm:-translate-y-1/2 sm:p-0">
            {/* Animated on an inner wrapper: the outer one owns the
                sm:-translate-y-1/2 centring, which a motion transform would replace. */}
            <motion.div variants={POP}>
              <Portrait member={member} priority={priority} />
            </motion.div>
          </div>

          {/* Details */}
          <div className="relative z-10 min-w-0 flex-1 pb-[78px] pl-3.5 pr-4 pt-4 sm:pb-[86px] sm:pl-[176px] sm:pr-6 sm:pt-6">
            <motion.h3 variants={RISE} id={`ucm-${member.slug}`} className="flex items-center gap-2 text-[19px] font-black leading-tight sm:text-[23px]">
              <span className="tnr-ucm-name truncate">{member.name}</span>
              <span className="tnr-ucm-badge inline-flex"><VerifiedBadge size={20} title="Verified TNR member" /></span>
            </motion.h3>
            <motion.p variants={RISE} className="mt-0.5 text-[13.5px] font-semibold text-[#5B6560] sm:text-[14.5px]">{designation}</motion.p>
            <motion.ul variants={RISE} className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-[#2F3A35] sm:text-[13.5px]">
              {place && (
                <li className="flex items-center gap-1.5">
                  <MapPin size={15} aria-hidden="true" className="tnr-ucm-icon shrink-0 text-[#0B6B4F]" />
                  <span className="truncate">UC: {place}</span>
                </li>
              )}
              {details.map((d, k) => (
                <li key={d.label} className="flex min-w-0 items-center gap-1.5">
                  {(place || k > 0) && <span aria-hidden="true" className="mr-2.5 hidden h-4 w-px bg-[#D9CFA8] sm:block" />}
                  <d.icon size={15} aria-hidden="true" className="tnr-ucm-icon shrink-0 text-[#0B6B4F]" />
                  <span className="sr-only">{d.label}: </span>
                  <span className="truncate">{d.text}</span>
                </li>
              ))}
            </motion.ul>
          </div>

          {/* Layered green strip — slides in from the right last */}
          <motion.div variants={SLIDE} className="tnr-ucm-strip absolute bottom-0 right-0 z-10 flex h-[62px] items-center gap-3 pl-4 pr-3 left-0 sm:left-[112px] sm:h-[66px] sm:pl-[80px] sm:pr-4">
            <span aria-hidden="true" className="tnr-ucm-strip-glide pointer-events-none absolute inset-0" />
            <span className="relative flex min-w-0 items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-bold text-white ring-1 ring-white/10">
              <Users size={16} aria-hidden="true" className="tnr-ucm-icon shrink-0 text-[#E8C976]" />
              <span className="truncate">{place ? `UC: ${place}` : 'Union Council'}</span>
            </span>
            <span aria-hidden="true" className="relative hidden h-7 w-px bg-white/20 sm:block" />
            <motion.a href={href} whileTap={{ scale: 0.97 }}
              aria-label={`View profile of ${member.name}`}
              className="tnr-ucm-btn relative ml-auto inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-full px-4 py-2 text-[13px] font-extrabold sm:px-5 sm:text-[14px]">
              <span aria-hidden="true" className="tnr-ucm-shine absolute inset-y-0 -left-1/2 w-1/2" />
              <span className="relative">View Profile</span>
              <ArrowRight size={16} strokeWidth={2.6} aria-hidden="true" className="tnr-ucm-arrow relative" />
            </motion.a>
          </motion.div>
        </div>
      </motion.article>
    </motion.li>
  );
}

/** A grid of cards with the staggered reveal. Used on the home page and on
 *  /about/uc-members, so the two cannot drift apart. */
export function UcMembersGrid({ members, priorityCount = 2 }) {
  const tilt = useCanTilt();
  const slot = useRevealQueue();
  return (
    <RevealQueue.Provider value={slot}>
      <ul className="grid grid-cols-1 gap-5 md:gap-6 lg:grid-cols-2">
        {members.map((m, i) => <UcMemberCard key={m.slug} member={m} index={i} tilt={tilt} priority={i < priorityCount} />)}
      </ul>
    </RevealQueue.Provider>
  );
}

function Heading() {
  const rise = (d) => ({ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay: d } } });
  return (
    <motion.header initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.6 }} className="text-center">
      <div className="flex items-center justify-center gap-4">
        <motion.span aria-hidden="true" className="h-px w-12 origin-right bg-gradient-to-l from-[#C9A227] to-transparent sm:w-24"
          variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.8, ease: EASE, delay: 0.15 } } }} />
        <motion.p variants={rise(0)} className="text-[11px] font-extrabold uppercase tracking-[.34em] text-[#063D2B] sm:text-[12.5px]">
          TNR Union Councils
        </motion.p>
        <motion.span aria-hidden="true" className="h-px w-12 origin-left bg-gradient-to-r from-[#C9A227] to-transparent sm:w-24"
          variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.8, ease: EASE, delay: 0.15 } } }} />
      </div>
      <div className="overflow-hidden">
        <motion.h2 id="ucm-heading" variants={{ hidden: { opacity: 0, y: '60%' }, show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: EASE, delay: 0.1 } } }}
          className="mt-3 text-[30px] font-black leading-tight text-[#0A2E22] sm:text-[44px]">
          Meet Our UC Coordinators
        </motion.h2>
      </div>
      <motion.p variants={rise(0.28)} className="mx-auto mt-3 max-w-2xl text-[14px] leading-relaxed text-[#4E5A54] sm:text-[16px]">
        Dedicated representatives working for the development and betterment of their Union Councils.
      </motion.p>
    </motion.header>
  );
}

function ViewAll({ href, count }) {
  return (
    <div className="mt-10 flex items-center justify-center gap-4">
      <span aria-hidden="true" className="hidden h-px w-24 bg-gradient-to-l from-[#C9A227]/70 to-transparent sm:block" />
      <motion.a href={href} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
        className="tnr-ucm-all group inline-flex items-center gap-3 rounded-full px-7 py-3.5 text-[15px] font-extrabold text-white">
        <Users size={18} aria-hidden="true" className="text-[#E8C976]" />
        View All UC Coordinators{count ? <span className="rounded-full bg-white/15 px-2 py-0.5 text-[12px]">{count}</span> : null}
        <ArrowRight size={17} strokeWidth={2.6} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
      </motion.a>
      <span aria-hidden="true" className="hidden h-px w-24 bg-gradient-to-r from-[#C9A227]/70 to-transparent sm:block" />
    </div>
  );
}

/** The home-page section. Renders nothing while loading or when nobody is
 *  appointed — the same rule the old section followed. */
export default function UcMembersShowcase({ members, loading, viewAllHref = '/about/uc-members' }) {
  const list = useMemo(() => members || [], [members]);
  const perPage = usePerPage();
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const [[page, dir], setPage] = useState([0, 0]);
  const go = useCallback((d) => setPage(([p]) => [Math.min(pages - 1, Math.max(0, p + d)), d]), [pages]);
  const jump = (i) => setPage(([p]) => [i, i > p ? 1 : -1]);
  const reduce = useReducedMotion();

  // Switching between desktop and mobile keeps the same first card in view.
  const prevPer = useRef(perPage);
  useEffect(() => {
    if (prevPer.current === perPage) return;
    const old = prevPer.current;
    prevPer.current = perPage;
    setPage(([p]) => [Math.min(pages - 1, Math.floor((p * old) / perPage)), 0]);
  }, [perPage, pages]);

  if (loading || !list.length) return null;
  const current = Math.min(page, pages - 1);
  const shown = list.slice(current * perPage, current * perPage + perPage);
  const paged = pages > 1;

  return (
    <section aria-labelledby="ucm-heading" className="tnr-ucm-section relative w-full overflow-hidden pb-16 pt-4">
      <span aria-hidden="true" className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[#C9A227]/10 blur-3xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -right-24 top-24 h-72 w-72 rounded-full bg-[#0B6B4F]/10 blur-3xl" />
      <div className="relative mx-auto max-w-[1400px] px-4">
        <Heading />

        <div className="relative mt-10"
          role={paged ? 'region' : undefined} aria-roledescription={paged ? 'carousel' : undefined}
          aria-label={paged ? `UC Coordinators, page ${current + 1} of ${pages}` : undefined}
          tabIndex={paged ? 0 : undefined}
          onKeyDown={paged ? (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } } : undefined}>
          {paged ? (
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <motion.div key={`${perPage}-${current}`} custom={dir}
                initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 60 }}
                animate={{ opacity: 1, x: 0, transition: { duration: 0.45, ease: EASE } }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -60, transition: { duration: 0.25, ease: EASE } }}
                drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18}
                onDragEnd={(_, info) => { if (info.offset.x < -70) go(1); else if (info.offset.x > 70) go(-1); }}
                className="touch-pan-y">
                <UcMembersGrid members={shown} />
              </motion.div>
            </AnimatePresence>
          ) : <UcMembersGrid members={shown} />}
        </div>

        {paged && (
          <div className="mt-7 flex items-center justify-center gap-3">
            <button type="button" onClick={() => go(-1)} disabled={current === 0} aria-label="Previous UC coordinators"
              className="tnr-ucm-nav grid h-11 w-11 place-items-center rounded-full disabled:opacity-40"><ChevronLeft size={20} aria-hidden="true" /></button>
            {pages <= MAX_DOTS ? (
              <div className="flex items-center gap-2" role="tablist" aria-label="Pages">
                {Array.from({ length: pages }, (_, i) => (
                  <button key={i} type="button" role="tab" aria-selected={i === current} aria-label={`Page ${i + 1}`} onClick={() => jump(i)}
                    className={`h-2.5 rounded-full transition-all duration-300 ${i === current ? 'w-7 bg-[#0B6B4F]' : 'w-2.5 bg-[#0B6B4F]/25 hover:bg-[#0B6B4F]/45'}`} />
                ))}
              </div>
            ) : (
              <span className="min-w-[64px] text-center text-[14px] font-extrabold tabular-nums text-[#063D2B]" aria-live="polite">
                {current + 1} <span className="font-semibold text-[#0B6B4F]/60">/ {pages}</span>
              </span>
            )}
            <button type="button" onClick={() => go(1)} disabled={current >= pages - 1} aria-label="Next UC coordinators"
              className="tnr-ucm-nav grid h-11 w-11 place-items-center rounded-full disabled:opacity-40"><ChevronRight size={20} aria-hidden="true" /></button>
          </div>
        )}

        {viewAllHref && <ViewAll href={viewAllHref} count={list.length} />}
      </div>
    </section>
  );
}
