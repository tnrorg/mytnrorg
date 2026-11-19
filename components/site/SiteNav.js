'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { motion, useScroll, useSpring, MotionConfig } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { LINK_META, DEFAULT_ICON, FEATURE } from './navMeta';
import { NAV } from './navConfig';
import AccountMenu from './AccountMenu';
import SearchOverlay from '@/components/search/SearchOverlay';
import NotificationBell from './NotificationBell';
import MobileBottomNav from './MobileBottomNav';

/* ── TNR header ───────────────────────────────────────────────────────────────
 *
 * A single deep-green capsule that floats over the page, in TNR's own palette:
 * logo on a light disc at the left, the sections centred, the current section
 * marked by a lighter pill, and one solid light button carrying Register.
 *
 * Two things about it are load-bearing rather than decorative:
 *
 * 1. THE BAR IS NARROWER THAN A FULL-WIDTH ROW, SO THE LABELS HAD TO SHRINK.
 *    Measured on the live site at a 1440px viewport, the eleven full-length
 *    labels needed 1355px — against roughly 1140px left in the container once
 *    the logo and the sign-in buttons had taken their share. The bar was
 *    already over budget before this redesign. The capsule renders each
 *    section's `short` label where navConfig gives one, at 12px rising to
 *    12.5px above 1536px, which brings the set inside the width at the 1280px
 *    breakpoint where the desktop bar first appears. The full names are
 *    untouched and are still what the mobile drawer shows.
 *
 * 2. THE SECTIONS WITH NO PAGE OF THEIR OWN ARE NO LONGER href="#".
 *    Initiatives, Media and Contact have no top-level route. They used to
 *    render as a link to "#", which scrolls a visitor to the top of whatever
 *    they were reading and looks broken. Each now points at its first built
 *    child instead, and where every child is still planned — Initiatives — it
 *    renders a real button that opens the menu, so it works by keyboard and
 *    on a touch screen as well as on hover.
 */
const mont = { fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' };

/* A dropdown entry. Planned pages render as a non-clickable row with a "Soon"
   chip rather than a link to a 404 — the roadmap stays visible and honest. */
function NavLink({ item, onNavigate, className }) {
  /* "Soon" items are greyed to read as unavailable, but grey-on-grey was
   * taking that to 2.3:1 — the label was decorative rather than legible, and
   * anyone with low vision simply could not read which features are coming.
   * gray-600 on gray-100 is 6.9:1 and still clearly muted beside a live link. */
  if (item.soon) return (
    <span className={`${className} flex items-center justify-between cursor-default text-gray-600`}
      aria-disabled="true">
      {item.label}
      <span className="ml-2 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide
        bg-gray-100 text-gray-600">Soon</span>
    </span>
  );
  return <a href={item.href} onClick={onNavigate} className={className}>{item.label}</a>;
}

/* One entry in a desktop mega-menu: an icon tile, the label, and a short line
   under it. Planned pages keep the same shape, muted and with a "Soon" chip,
   so the grid stays even and the roadmap stays visible. */
function MegaItem({ item, onNavigate }) {
  const meta = LINK_META[item.href] || {};
  const Icon = meta.icon || DEFAULT_ICON;
  const body = (
    <>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 transition-colors duration-200
        ${item.soon ? 'bg-gray-50 text-gray-400 ring-gray-100'
          : 'bg-[#0B6B4F]/[.07] text-[#0B6B4F] ring-[#0B6B4F]/10 group-hover:bg-[#0B6B4F] group-hover:text-white group-focus-visible:bg-[#0B6B4F] group-focus-visible:text-white'}`}>
        <Icon size={17} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`flex items-center gap-1.5 text-[13.5px] font-bold leading-tight ${item.soon ? 'text-gray-500' : 'text-[#15231D]'}`}>
          <span className="truncate">{item.label}</span>
          {item.soon && <span className="rounded-full bg-gray-100 px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wide text-gray-600">Soon</span>}
        </span>
        {meta.desc && <span className="mt-0.5 block truncate text-[12px] leading-snug text-gray-500">{meta.desc}</span>}
      </span>
    </>
  );
  if (item.soon) return (
    <span role="menuitem" aria-disabled="true" className="flex cursor-default items-start gap-3 rounded-2xl px-3 py-2.5">{body}</span>
  );
  return (
    <a role="menuitem" href={item.href} onClick={onNavigate}
      className="group flex items-start gap-3 rounded-2xl px-3 py-2.5 outline-none transition-colors duration-200
        hover:bg-[#0B6B4F]/[.05] focus-visible:bg-[#0B6B4F]/[.07] focus-visible:ring-2 focus-visible:ring-[#C89A2B]/60">
      {body}
    </a>
  );
}

/* Is an election open for voting right now? Drives the pulsing "live" dot on
   Election. Cached for five minutes in the tab so moving between pages does
   not ask again; any failure simply means no dot. */
function useVotingOpen() {
  const [live, setLive] = useState(false);
  useEffect(() => {
    let off = false;
    try {
      const c = JSON.parse(sessionStorage.getItem('tnr_vote_open') || 'null');
      if (c && Date.now() - c.t < 300000) { setLive(!!c.v); return undefined; }
    } catch { /* no cache */ }
    fetch('/api/public/election', { cache: 'no-store' })
      .then(r => r.json())
      .then(j => {
        const v = !!j?.election?.voting_open;
        if (!off) setLive(v);
        try { sessionStorage.setItem('tnr_vote_open', JSON.stringify({ v, t: Date.now() })); } catch { /* private mode */ }
      })
      .catch(() => {});
    return () => { off = true; };
  }, []);
  return live;
}

/* Strip the query and the fragment, and the trailing slash, so
   '/opportunities?category=Job' and '/election-portal#process' compare as the
   routes they actually are. */
const routeOf = (href) => String(href).split('?')[0].split('#')[0].replace(/\/+$/, '');

export default function SiteNav() {
  const [open, setOpen] = useState(null);      // desktop dropdown label
  const [mobile, setMobile] = useState(false);
  const [acc, setAcc] = useState(null);        // mobile accordion
  const [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hover, setHover] = useState(null);     // where the sliding pill sits
  const votingOpen = useVotingOpen();
  /* How far down the page the reader is, 0 → 1, as a motion value: scrolling
     updates one transform on one element and re-renders nothing. The spring
     only takes the steps out of it — a mouse wheel moves the page in jumps,
     and a bar that jumps with it looks like a loading bar that is struggling. */
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 });
  const ref = useRef(null);
  const pathname = usePathname() || '/';

  /* Which section is the visitor in?
   *
   * LONGEST MATCH WINS, and that is the whole point. Several sections share a
   * prefix — About TNR owns /about, while Leadership owns /about/advisory-council
   * and /about/executive-committee under it. A plain startsWith test lights up
   * both, and two highlighted pills tell the visitor nothing. Scoring by the
   * length of the matched route picks the more specific owner, so the council
   * page marks Leadership and only Leadership. */
  const activeLabel = useMemo(() => {
    if (pathname === '/') return 'Home';
    let best = null, bestLen = 0;
    for (const n of NAV) {
      for (const href of [n.href, ...(n.items || []).map(i => i.href)]) {
        if (!href) continue;
        const p = routeOf(href);
        if (!p) continue;   // '/' — only ever matched by the exact test above
        const hit = pathname === p || pathname.startsWith(`${p}/`);
        if (hit && p.length > bestLen) { bestLen = p.length; best = n.label; }
      }
    }
    return best;
  }, [pathname]);

  useEffect(() => {
    // A click anywhere outside the header bar closes the nav dropdown;
    // Escape does the same from the keyboard.
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(null);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(null); setMobile(false); setSearch(false); }
      /* Ctrl+K / Cmd+K opens search from anywhere on the page. preventDefault
         because browsers bind the same keys to their own address-bar search. */
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(null); setMobile(false); setSearch(true);
      }
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  /* Has the page moved? Once it has, the capsule is floating over content
     rather than over the top of the page, and it is given a deeper shadow and
     a frosted edge to say so.

     Passive, and it only sets state when the answer CHANGES — so scrolling the
     whole page costs two renders, not one per frame. Nothing about the
     capsule's size changes, so the page beneath never shifts. */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Full-screen mobile menu: stop the page behind it from scrolling.
  useEffect(() => {
    document.body.style.overflow = mobile ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobile]);

  return (
    <>
    {/* There is no bar above the capsule any more.

        The dark strip that used to sit here — tagline, "Help Center", "Contact
        Us" and the social icons — was removed at the owner's request. Nothing
        it linked to is unreachable: Contact is in the capsule's own menu and
        "Help Center" pointed at /help, a page that never existed. The social
        icons now appear only in the Follow Us section of the home page — if
        they are wanted on every page, the footer is the place for them.

        The request it made on every page load (/api/public/site-header) went
        with it. Follow Us still makes that request, on the home page only. */}

    {/* The sticky band is transparent and has no backdrop of its own, which is
        what makes the capsule read as floating: the page scrolls past in the
        gap above and beside it, rather than under a full-width panel. */}
    <div className="sticky top-0 z-50 px-2.5 pt-2.5 pb-1 sm:px-4 sm:pt-3.5 sm:pb-1.5 pointer-events-none">
      {/* Gold hairline as an inset ring rather than a border, so it does not
          add to the capsule's box and nudge the 1400px width budget. */}
      <header ref={ref}
        className="pointer-events-auto relative mx-auto flex max-w-[1400px] items-center gap-2 rounded-full p-2"
        style={{
          ...mont,
          /* Very slightly translucent once scrolled, so the blur behind it
             has something to show through; the gold ring brightens a touch.
             Only the shadow animates — a gradient cannot be tweened, and at
             94% the swap is not visible. */
          background: scrolled
            ? 'linear-gradient(100deg,rgba(10,61,44,.94),rgba(14,81,56,.94) 55%,rgba(10,61,44,.94))'
            : 'linear-gradient(100deg,#0A3D2C,#0E5138 55%,#0A3D2C)',
          WebkitBackdropFilter: scrolled ? 'blur(14px) saturate(140%)' : undefined,
          backdropFilter: scrolled ? 'blur(14px) saturate(140%)' : undefined,
          boxShadow: scrolled
            ? '0 18px 44px -14px rgba(4,26,19,.62), 0 2px 8px -2px rgba(4,26,19,.30), inset 0 0 0 1px rgba(200,154,43,.34), inset 0 1px 0 rgba(255,255,255,.07)'
            : '0 12px 32px -12px rgba(4,26,19,.50), inset 0 0 0 1px rgba(200,154,43,.22), inset 0 1px 0 rgba(255,255,255,.07)',
          transition: 'box-shadow .35s ease',
        }}>
        {/* Logo, left on every breakpoint — where a reader looks for "home",
            and where a screen reader lands first.

            ON A LIGHT DISC, AND THAT IS NOT A STYLE CHOICE. The mark is 70%
            dark pixels with a mean luminance of 72, so it was drawn for a
            white page; placed straight onto the deep green it all but
            disappears. The disc gives it the light ground it was made for. */}
        <a href="/" aria-label="Tehreek-e-Nojawanan Roundu — home"
          className="group flex shrink-0 items-center gap-2.5 rounded-full">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-white
            transition-transform duration-micro group-hover:scale-[1.04]"
            style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,43,.45), 0 0 0 3px rgba(200,154,43,.12)' }}>
            <img src="/tnr-logo.png" alt="TNR" className="h-9 w-9 object-contain" />
          </span>
          {/* Wordmark — only where the bar has room (2xl), and it tucks away
              once the page is scrolled so the capsule reads lighter. */}
          <span aria-hidden="true"
            className={`hidden overflow-hidden whitespace-nowrap leading-none transition-all duration-300 2xl:block
              ${scrolled ? 'max-w-0 opacity-0' : 'max-w-[120px] pr-2 opacity-100'}`}>
            <span className="block text-[14px] font-black tracking-[.16em] text-white">TNR</span>
            <span className="mt-1 block text-[9.5px] font-bold uppercase tracking-[.2em] text-[#E8C976]">Roundu · GB</span>
          </span>
        </a>

        {/* Desktop nav.

            ONE PILL THAT SLIDES. The lighter capsule behind a link is a single
            shared-layout element (layoutId), so it glides from the current
            section to whatever the pointer or keyboard focus is on, and back
            when it leaves — instead of every link flashing its own background.
            The current section also carries a short gold underline.
            MotionConfig "user" turns the glide into a cut for anyone who has
            asked their system for reduced motion. */}
        <MotionConfig reducedMotion="user">
        <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 xl:flex"
          onMouseLeave={() => setHover(null)}>
          {NAV.map((n, idx) => {
            const active = activeLabel === n.label;
            const lit = (hover ?? activeLabel) === n.label;
            /* No page of its own → its first built child, so the label is
               never a link to nowhere. All children still planned → null, and
               the branch below renders a button instead of a link. */
            const target = n.href || n.items?.find(i => !i.soon)?.href || null;
            const live = n.highlight && votingOpen;
            const cls = `relative z-0 flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-2 text-[12px]
              font-semibold tracking-[.01em] outline-none transition-colors duration-200 2xl:px-2.5 2xl:text-[12.5px]
              focus-visible:ring-2 focus-visible:ring-[#E6C36A]/70
              ${lit || active ? 'text-white'
                : n.highlight ? 'text-[#E8C976] hover:text-[#F3E4B3]'
                : 'text-white/[.78] hover:text-white'}`;
            const chevron = n.items && (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true"
                className={`opacity-60 transition-transform duration-200 ${open === n.label ? 'rotate-180' : ''}`}>
                <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="3"
                  strokeLinecap="round" strokeLinejoin="round" /></svg>
            );
            const deco = (
              <>
                {lit && (
                  <motion.span layoutId="tnr-nav-pill" aria-hidden="true"
                    className="absolute inset-0 -z-10 rounded-full"
                    style={{ background: active ? 'rgba(255,255,255,.15)' : 'rgba(255,255,255,.085)',
                      boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.09)' }}
                    transition={{ type: 'spring', stiffness: 460, damping: 36, mass: 0.6 }} />
                )}
                {active && (
                  <motion.span layoutId="tnr-nav-underline" aria-hidden="true"
                    className="absolute bottom-[3px] left-3 right-3 h-[2px] rounded-full"
                    style={{ background: 'linear-gradient(90deg,#C89A2B,#F3E4B3)' }} />
                )}
              </>
            );
            /* A pulsing red dot while voting is open — Election stops being
               gold text and becomes something that is visibly happening. */
            const liveDot = live && (
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
              </span>
            );
            const label = (
              <>
                {deco}{liveDot}{n.short || n.label}
                {live && <span className="sr-only"> (voting open)</span>}
                {chevron}
              </>
            );

            /* Menus on the right half of the bar open leftwards, so a wide
               panel never runs off the screen. */
            const alignRight = idx >= Math.ceil(NAV.length / 2);
            const feature = FEATURE[n.label];
            const twoCols = (n.items?.length || 0) > 5;
            const width = twoCols ? (feature ? 800 : 580) : (feature ? 530 : 320);

            return (
              <div key={n.label} className="relative"
                onMouseEnter={() => { setHover(n.label); if (n.items) setOpen(n.label); }}
                onMouseLeave={() => n.items && setOpen(null)}
                onFocus={() => { setHover(n.label); if (n.items) setOpen(n.label); }}
                onBlur={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget)) return;
                  setHover(null);
                  setOpen(o => (o === n.label ? null : o));
                }}>
                {target ? (
                  <a href={target} className={cls} aria-current={active ? 'page' : undefined}
                    aria-haspopup={n.items ? 'menu' : undefined} aria-expanded={n.items ? open === n.label : undefined}>
                    {label}
                  </a>
                ) : (
                  /* Every child is still planned, so there is nowhere to go.
                     A button that opens the menu is honest about that, and
                     unlike the old href="#" it works from the keyboard. */
                  <button type="button" className={cls}
                    aria-expanded={open === n.label} aria-haspopup="menu"
                    onClick={() => setOpen(o => (o === n.label ? null : n.label))}>
                    {label}
                  </button>
                )}

                {n.items && open === n.label && (
                  /* pt-3 rather than a margin: the padding keeps the panel
                     touching the trigger, so moving the pointer down into the
                     menu never crosses a gap that would close it. */
                  <div className={`absolute top-full pt-3 ${alignRight ? 'right-0' : 'left-0'}`}>
                    <motion.div role="menu" aria-label={n.label}
                      initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                      className="rounded-[22px] bg-white p-2.5"
                      style={{ width, maxWidth: 'calc(100vw - 2rem)',
                        transformOrigin: alignRight ? 'top right' : 'top left',
                        boxShadow: '0 28px 64px -20px rgba(4,26,19,.45), 0 4px 14px -6px rgba(4,26,19,.18), 0 0 0 1px rgba(200,154,43,.18)' }}>
                      <div className="flex items-center justify-between px-3 pb-1.5 pt-1">
                        <span className="text-[10.5px] font-black uppercase tracking-[.18em] text-[#A07A1C]">{n.label}</span>
                        {n.href && (
                          <a href={n.href} className="group inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold text-[#0B6B4F]
                            outline-none hover:bg-[#0B6B4F]/[.06] focus-visible:ring-2 focus-visible:ring-[#C89A2B]/60">
                            Overview <ArrowRight size={13} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
                          </a>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <div className={`grid min-w-0 flex-1 content-start gap-0.5 ${twoCols ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          {n.items.map(item => <MegaItem key={item.label} item={item} onNavigate={() => setOpen(null)} />)}
                        </div>
                        {feature && (
                          <a href={feature.href}
                            className="group relative flex w-[200px] shrink-0 flex-col justify-between gap-6 overflow-hidden rounded-2xl p-4 text-white
                              outline-none focus-visible:ring-2 focus-visible:ring-[#C89A2B]"
                            style={{ background: 'linear-gradient(155deg,#0F5A3E 0%,#0A3D2C 70%)',
                              boxShadow: 'inset 0 0 0 1px rgba(200,154,43,.28)' }}>
                            <img src="/tnr-logo.png" alt="" aria-hidden="true"
                              className="pointer-events-none absolute -bottom-7 -right-7 h-28 w-28 object-contain opacity-[.09]" />
                            <span className="text-[10px] font-black uppercase tracking-[.2em] text-[#E8C976]">Featured</span>
                            <span className="relative">
                              <span className="block text-[16px] font-black leading-snug">{feature.title}</span>
                              <span className="mt-1.5 block text-[12px] leading-relaxed text-white/70">{feature.text}</span>
                            </span>
                            <span className="relative inline-flex items-center gap-1 text-[12.5px] font-bold text-[#F3E4B3]">
                              {feature.cta}
                              <ArrowRight size={14} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1" />
                            </span>
                          </a>
                        )}
                      </div>
                    </motion.div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        </MotionConfig>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" onClick={() => { setMobile(false); setSearch(true); }}
            aria-label="Search TNR" aria-haspopup="dialog" aria-expanded={search}
            title="Search (Ctrl+K)"
            className="grid h-10 w-10 place-items-center rounded-full text-white/80
              transition-colors duration-micro hover:bg-white/10 hover:text-white xl:h-9 xl:w-9">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
              <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
          {/* LOGIN + REGISTER for a visitor; the member's own avatar and menu
              once they are signed in. Which one is decided by the server, from
              the token — not by the token's mere presence.
              tone="dark" so both read against the green rather than vanishing. */}
          <AccountMenu tone="dark" />
          {/* Tablets only (md to xl): phones have the bell in the bottom bar,
              and the desktop header keeps its account menu exactly as it
              was. Members only — see the file. */}
          <NotificationBell className="hidden md:grid xl:hidden" />
          <button type="button" onClick={() => setMobile(m => !m)}
            aria-label="Menu" aria-expanded={mobile}
            className="grid h-10 w-10 place-items-center rounded-full text-white
              transition-colors duration-micro hover:bg-white/10 xl:hidden">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" /></svg>
          </button>
        </div>

        {/* Reading progress: a gold hairline along the foot of the capsule that
            fills as the page is scrolled. Inset far enough to stay inside the
            capsule's rounded ends, decorative (aria-hidden) and click-through,
            and empty at the top of the page — so it is not there at all until
            the reader has started moving. */}
        <span aria-hidden="true" data-nav-progress=""
          className="pointer-events-none absolute bottom-[3px] left-8 right-8 h-[2px] overflow-hidden rounded-full">
          <motion.span className="block h-full w-full origin-left rounded-full"
            style={{ scaleX: progress,
              background: 'linear-gradient(90deg,rgba(200,154,43,.55),#E6C36A 60%,#F4DC9A)' }} />
        </span>
      </header>

    </div>

    {/* Global search. Portalled to <body> by the component itself, so it is
        not trapped inside the sticky capsule's stacking context. */}
    <SearchOverlay open={search} onClose={() => setSearch(false)} />

    {/* Mobile menu.
        Covers the whole viewport and carries its own header row. It used to be
        pinned to top-[61px] — a hard-coded guess at the header's height, which
        the capsule has now changed. Owning the full screen removes the magic
        number for good. */}
    {mobile && (
      <div className="tnr-drawer fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-white xl:hidden"
        style={mont}>
        <div className="sticky top-0 flex items-center gap-2 px-4 py-3"
          style={{ background: 'linear-gradient(100deg,#0A3D2C,#0E5138 55%,#0A3D2C)' }}>
          <span className="grid h-10 w-10 place-items-center rounded-full bg-white">
            <img src="/tnr-logo.png" alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
          </span>
          <span className="text-[13px] font-bold uppercase tracking-wide text-white">Menu</span>
          <button type="button" onClick={() => setMobile(false)} aria-label="Close menu"
            className="ml-auto grid h-10 w-10 place-items-center rounded-full text-white
              transition-colors duration-micro hover:bg-white/10">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" /></svg>
          </button>
        </div>

        {NAV.map(n => (
          <div key={n.label} className="border-b border-gray-50">
            {n.items ? (
              <>
                <button onClick={() => setAcc(acc === n.label ? null : n.label)}
                  aria-expanded={acc === n.label}
                  className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold
                    uppercase tracking-wide text-gray-700">
                  {n.label}
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"
                    className={`transition ${acc === n.label ? 'rotate-180' : ''}`}>
                    <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="3"
                      strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                {acc === n.label && (
                  <div className="tnr-drawer-sub bg-gray-50/60 pb-2">
                    {n.href && <a href={n.href} onClick={() => setMobile(false)}
                      className="block px-7 py-2 text-sm font-semibold text-[#0B6B4F]">Open {n.label} →</a>}
                    {n.items.map(item => (
                      <NavLink key={item.label} item={item} onNavigate={() => setMobile(false)}
                        className="block px-7 py-2.5 text-sm text-gray-600" />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <a href={n.href} onClick={() => setMobile(false)}
                className="block px-4 py-3 text-sm font-semibold uppercase tracking-wide text-gray-700">
                {n.label}
              </a>
            )}
          </div>
        ))}

        {/* At the foot of the drawer, so someone who scrolls the whole menu
            still finds a way in without going back to the top. Shows the
            member's own links once they are signed in. */}
        <div className="space-y-2.5 p-4">
          <AccountMenu variant="mobile" onNavigate={() => setMobile(false)} />
        </div>
      </div>
    )}

    {/* Phones only: HOME | FEED | ACCOUNT. Hidden by the stylesheet from md up,
        so tablets and desktops are untouched. */}
    <MobileBottomNav />
    </>
  );
}
