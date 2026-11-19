'use client';
import DocPage, { Section, P } from '@/components/site/DocPage';
import Breakout from '@/components/site/Breakout';
import { AmbassadorGrid } from '@/components/home/AmbassadorSection';
import { UC_MEMBERS_INTRO } from '@/components/home/UniversityAmbassadors';
import { useLeadership } from '@/components/site/useLeadership';

/* The whole Union Council Members roster — the home page shows a preview of
 * it straight after the Central Executive Committee. */
export default function UcMembersPage() {
  const { ucMembers, loading } = useLeadership();

  return (
    <DocPage eyebrow="Leadership" title="Union Council Members"
      lead="TNR's members leading the organisation in each Union Council of Roundu."
      source="TNR leadership records — maintained by the Central Executive Committee.">

      <Section title="Role"><P>{UC_MEMBERS_INTRO}</P></Section>

      <Section title={loading ? 'Members' : `Members (${ucMembers.length})`}>
        {/* Out of the reading column — see components/site/Breakout.js. */}
        <Breakout>
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6"
              aria-hidden="true">
              {[0, 1, 2, 3].map(i => (
                <div key={i}
                  className="h-[16rem] sm:h-[25rem] rounded-tnr-lg border border-gray-100
                    bg-white/60 animate-pulse" />
              ))}
            </div>
          ) : ucMembers.length ? (
            <AmbassadorGrid members={ucMembers} />
          ) : (
            <p className="text-sm text-gray-500">
              Union Council Members will appear here once they are appointed.
            </p>
          )}
        </Breakout>
      </Section>
    </DocPage>
  );
}
