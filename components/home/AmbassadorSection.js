'use client';
import { ArrowRight } from 'lucide-react';
import ExecutiveCard, { executiveHref } from '@/components/site/ExecutiveCard';
import { Reveal } from '@/components/ui';
import CardCarousel from '@/components/ui/CardCarousel';
import { COLORS } from '@/lib/design/tokens';

const C = { deep: '#063D2B', gold: '#D4A72C' };
const mont = { fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' };

/* An ambassador roster on the home page.
 *
 * ONE COMPONENT, TWO BODIES. Country Ambassadors and University Ambassadors
 * differ only in their heading, their wording and which array they read — the
 * card, the grid, the reveal behaviour and the empty-state rule are identical.
 * Copying the file to add the second roster would have meant that a fix to the
 * grid, or to the `key` trick below, landed in one of them and not the other;
 * that is exactly how the meetings invite picker came to be missing a body
 * that the server had known about for weeks.
 *
 * IT RENDERS NOTHING WHEN THE ROSTER IS EMPTY.
 *
 * Not an empty grid, not a heading with white space under it, not a row of
 * "To Be Announced" cards — `return null`. The Advisory Council and the CEC
 * have fixed establishments, so a placeholder there is accurate between terms.
 * Ambassadors are appointed per campus and per country with no fixed number,
 * so an empty section would be advertising a body that does not yet exist.
 * The section appears the moment the first one is added in admin.
 *
 * It also stays silent while the roster is loading. The CEC section above it
 * already shows skeleton panels and carries the page's loading state; a second
 * set of pulsing boxes under it would read as the page breaking, and this
 * section may legitimately have nothing to show once loaded.
 */
/** Just the grid — no heading, no intro. Used by this section and by the
 *  full-roster pages under /about, so the two cannot drift apart. */
export function AmbassadorGrid({ members, className = '' }) {
  return (
    <div className={`grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6 ${className}`}>
      {members.map((m, i) => <ExecutiveCard key={m.slug} member={m} index={i} />)}
    </div>
  );
}

/* The portrait's real width at each breakpoint in the moving row — the same
   counts as the Advisory Council's (1.25, 2.3, 3 and 4 across). */
const CAROUSEL_SIZES = '(max-width: 639px) 78vw, (max-width: 767px) 42vw, (max-width: 1279px) 32vw, 340px';

/* The whole card opens the profile, as on the Advisory Council row. */
const openProfile = (m, ev) => {
  const href = executiveHref(m);
  if (ev.metaKey || ev.ctrlKey || ev.shiftKey) window.open(href, '_blank', 'noopener');
  else window.location.assign(href);
};

/**
 * @param viewAllHref the page carrying the whole roster as a grid
 */
export default function AmbassadorSection({ title, intro, members, loading, viewAllHref }) {
  if (loading || !members?.length) return null;

  return (
    /* pb-16 and no top padding — see the note in ExecutiveCommittee. Every
       section on this page pads only its own bottom, so the gaps stay at a
       uniform 64px instead of compounding. */
    <section className="max-w-[1400px] mx-auto px-4 pb-16 w-full">
      <Reveal className="flex items-center justify-center gap-3">
        <span className="h-px w-10 sm:w-20" style={{ background: `${C.gold}66` }} />
        <h2 style={{ ...mont, color: C.deep }}
          className="text-lg sm:text-xl font-black uppercase tracking-wide text-center">
          {title}
        </h2>
        <span className="h-px w-10 sm:w-20" style={{ background: `${C.gold}66` }} />
      </Reveal>

      <Reveal delay={0.06}>
        <p className="mt-3 text-center text-sm text-gray-600 max-w-3xl mx-auto leading-relaxed">
          {intro}
        </p>
      </Reveal>

      {/* EVERY AMBASSADOR, AS ONE SLOWLY MOVING ROW — the same row as the
          Advisory Council (components/ui/CardCarousel.js): right to left,
          pauses under the mouse, can be dragged or swiped, no buttons.

          It replaces the eight-card preview grid. The preview existed because
          27 University Ambassadors in a grid made that section nearly three
          times taller than any other; a single row is one card tall however
          many there are, so nobody needs to be cut off any more. With only a
          handful — too few to fill the row and loop — it stands still and
          centred, as the council row does.

          The card is the same ExecutiveCard the grids use, told not to run
          its own fade-in (a card sliding in from the edge must arrive solid). */}
      <Reveal className="mt-9" delay={0.08}>
        <CardCarousel items={members} label={title} noun="ambassadors" onOpen={openProfile}
          renderItem={(m, i, { near }) => (
            <ExecutiveCard member={m} index={i}
              card={{ reveal: false, imageSizes: CAROUSEL_SIZES, eager: near }} />
          )} />
      </Reveal>

      {/* The full roster as a grid, on its own page — for someone who wants to
          look through everyone at once rather than watch them pass. */}
      {viewAllHref && (
        <Reveal className="mt-6 flex justify-center">
          <a href={viewAllHref}
            className="group inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold
              text-white transition-transform duration-standard hover:-translate-y-0.5"
            style={{ background: `linear-gradient(135deg,${COLORS.green700},${COLORS.green900})` }}>
            View all {members.length} {title}
            <ArrowRight size={15} strokeWidth={2.6} aria-hidden="true"
              className="transition-transform duration-standard group-hover:translate-x-0.5" />
          </a>
        </Reveal>
      )}
    </section>
  );
}
