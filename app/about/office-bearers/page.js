'use client';
import DocPage, { Section, P, TickList, Callout, C } from '@/components/site/DocPage';
import UcCoordinatorCallout from '@/components/site/UcCoordinatorCallout';
import { OFFICE_BEARERS, OTHER_OFFICE_BEARERS, UC_VILLAGE_OFFICE_BEARERS, CORE_LEADERSHIP_CRITERIA } from '@/content/aboutTnr';

export default function OfficeBearersPage() {
  return (
    <DocPage eyebrow="Governance" title="Office Bearers"
      lead="Eligibility criteria and responsibilities for each leadership position."
      source="TNR Governance Handbook — Chapter 4, Sections 4.3–4.13.">

      {/* At the top, and only while a call is actually open.
       *
       * Someone reading the eligibility criteria for a leadership position is
       * the single most likely person on the site to want to apply for one —
       * so the invitation belongs here, above the criteria they are about to
       * measure themselves against, rather than buried after them. */}
      <UcCoordinatorCallout />

      <Section title="General Requirements">
        <P>To be eligible for any position in the CEC, a person must:</P>
        <TickList items={CORE_LEADERSHIP_CRITERIA} />
      </Section>

      <Section title="Position-Specific Criteria">
        <P>In addition to the general criteria above, each position carries its own requirements and responsibilities.</P>
        <div className="space-y-4">
          {OFFICE_BEARERS.map(o => (
            <div key={o.role} className="rounded-2xl border border-gray-200 p-5">
              <div className="text-[11px] font-bold uppercase tracking-[.2em]" style={{ color: C.gold }}>Section {o.section}</div>
              <h3 className="font-black text-[16px] mb-2" style={{ color: C.deep }}>{o.role}</h3>
              <p className="mb-3 text-[14px] leading-[1.75] text-gray-700">{o.intro}</p>
              {o.must && <TickList items={o.must} />}
              {o.shallIntro && <p className="mb-3 mt-4 text-[14px] font-semibold leading-[1.75] text-gray-700">{o.shallIntro}</p>}
              <TickList items={o.shall} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Union Council and Village Committee Office-Bearers">
        <Callout label="Representation of Women">{OTHER_OFFICE_BEARERS}</Callout>
        <div className="mt-5">
          <P>{UC_VILLAGE_OFFICE_BEARERS.intro}</P>
          <TickList items={UC_VILLAGE_OFFICE_BEARERS.must} />
          <div className="mt-5"><P>{UC_VILLAGE_OFFICE_BEARERS.leadIntro}</P></div>
          <TickList items={UC_VILLAGE_OFFICE_BEARERS.leadShall} />
        </div>
      </Section>
    </DocPage>
  );
}
