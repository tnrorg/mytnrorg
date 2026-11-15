'use client';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import LeadershipCircle from '@/components/leadership/LeadershipCircle';
import { CEC_INTRO } from '@/content/executiveCommittee';
import { useLeadership } from '@/components/site/useLeadership';
import { Reveal } from '@/components/ui';

const C = { deep: '#063D2B', gold: '#D4A72C' };
const mont = { fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' };

/* Central Executive Committee roster.
 *
 * Lifted out of app/page.js so that page could become a server component. It
 * was the only thing on the home page calling a hook, and that single hook was
 * forcing the whole page — including the hero — to render on the client. The
 * hero image could not begin downloading until React had hydrated, which was
 * most of a 3.7s LCP. Everything else the page renders was already a client
 * component in its own file and needed no change.
 */
export default function ExecutiveCommittee() {
  const { executive, loading } = useLeadership();
  return (
    /* pb-16 and NO top padding — the convention every other section on this
       page follows (CouncilSection, MembersPreview, CoreAreas). Each pads
       only its own bottom, so neighbours produce one uniform 64px gap.

       This was py-14, which added 56px of top padding ON TOP of the previous
       section's 64px bottom: measured on the live page, the space between the
       Advisory Council and this heading was 120px — the largest gap on the
       page and nearly double the rhythm everywhere else.

       A plain block comment, not a braced one: directly after `return (` the
       braced form is an object literal, not a comment, and will not compile. */
    <section className="max-w-[1400px] mx-auto px-4 pb-16 w-full">
      <Reveal className="flex items-center justify-center gap-3">
        <span className="h-px w-10 sm:w-20" style={{ background: `${C.gold}66` }} />
        <h2 style={{ ...mont, color: C.deep }} className="text-lg sm:text-xl font-black uppercase tracking-wide text-center">Central Executive Committee</h2>
        <span className="h-px w-10 sm:w-20" style={{ background: `${C.gold}66` }} />
      </Reveal>
      <Reveal delay={0.06}>
        <p className="mt-3 text-center text-sm text-gray-600 max-w-3xl mx-auto leading-relaxed">{CEC_INTRO}</p>
      </Reveal>

      {/* The President at the centre, the rest of the committee around them
          (components/leadership/LeadershipCircle.js — it handles the tablet
          ring and the stacked phone layout itself).

          While the roster is in flight, a quiet placeholder in the same shape
          rather than "To Be Announced" cards: swapping those for real names a
          moment later reads as the page glitching, and a slow request could
          leave office bearers looking unfilled when they are not. */}
      {loading ? (
        <div className="mt-10 flex flex-col items-center gap-8" aria-hidden="true">
          <div className="h-[150px] w-[150px] lg:h-[196px] lg:w-[196px] rounded-full bg-gray-100 animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-10 gap-y-6">
            {[0, 1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-[92px] w-[92px] rounded-full bg-gray-100 animate-pulse" />
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-10">
          <LeadershipCircle members={executive} />
        </div>
      )}

      <div className="mt-8 flex justify-center">
        <Link href="/about/executive-committee"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0A5C3E] hover:text-[#063D2B] underline-offset-4 hover:underline">
          Meet the full committee <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
