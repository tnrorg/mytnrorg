'use client';
import { ArrowRight } from 'lucide-react';
import DocPage, { Section, P, TickList, Callout, C, sectionId } from '@/components/site/DocPage';
import { CONSTITUTION, CORE_LEADERSHIP_CRITERIA } from '@/content/aboutTnr';
import { ROLES } from '@/lib/membership/roles';
import { STEPS, MIN_AGE, MAX_AGE } from '@/lib/membership/validateApplication';
import { DECLARATION_TEXT } from '@/lib/membership/options';

/* Eligibility & Guidelines — assembled from the sources the site already
   follows: Constitution Article III, the membership types on the form, the
   form's own steps and declaration, and the Leadership Qualification
   Criteria. Change those and this page changes with them. */
const MEMBERSHIP = CONSTITUTION.find(a => a.article === 'Article III');

export default function EligibilityPage() {
  const toc = ['Who Can Join', 'Membership Types', 'How to Apply', 'Leadership Positions', 'The Declaration']
    .map(t => ({ id: sectionId(t), title: t }));

  return (
    <DocPage toc={toc} eyebrow="Membership" title="Eligibility & Guidelines"
      lead="Who can join TNR, the types of membership, and what applying involves.">
      <Section title="Who Can Join">
        <TickList items={[
          ...MEMBERSHIP.clauses.map(([n, t]) => `${t} (Clause ${n})`),
          `The application form accepts applicants aged ${MIN_AGE} to ${MAX_AGE}.`,
        ]} />
      </Section>

      <Section title="Membership Types">
        <P>One application form serves every type. The type you choose is a request: the committee sets the final role when it approves your application, so leadership positions cannot be claimed by choosing them on the form.</P>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLES.map(r => (
            <div key={r.key} className="rounded-2xl border border-gray-200 p-4">
              <div className="font-black text-[15.5px]" style={{ color: C.deep }}>{r.label}</div>
              <div className="mt-1 text-[14px] leading-relaxed text-gray-600">{r.blurb}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="How to Apply">
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.key} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-black text-white" style={{ background: C.green }}>{i + 1}</span>
              <span className="text-[15px] leading-relaxed text-gray-700"><strong style={{ color: C.deep }}>{s.title}.</strong> {s.blurb}</span>
            </li>
          ))}
        </ol>
        <P>After you submit, you can follow your application on <a href="/membership/status" className="font-semibold underline" style={{ color: C.green }}>Check Application Status</a>. Once approved, sign in to the Member Portal with the email and password you chose.</P>
      </Section>

      <Section title="Leadership Positions">
        <P>Members applying for the Central Executive Committee or another office must also meet the TNR Leadership Qualification Criteria (Constitution, Clause 2.10.2). A candidate should:</P>
        <TickList items={CORE_LEADERSHIP_CRITERIA} />
      </Section>

      <Section title="The Declaration">
        <P>Every applicant confirms the following before submitting:</P>
        <Callout label="Membership declaration">{DECLARATION_TEXT}</Callout>
        <div className="mt-4"><P>Members are expected to follow the <a href="/about/code-of-conduct" className="font-semibold underline" style={{ color: C.green }}>Code of Conduct</a>.</P></div>
      </Section>

      <a href="/membership/apply" className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14px] font-bold text-white" style={{ background: C.green }}>
        Become a Member <ArrowRight size={16} aria-hidden="true" />
      </a>
    </DocPage>
  );
}
