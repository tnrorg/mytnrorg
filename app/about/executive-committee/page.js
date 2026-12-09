'use client';
import DocPage, { Section, P, TickList, Callout, C } from '@/components/site/DocPage';
import { CEC_ROLE, CEC_ELECTED, CEC_APPOINTED, CEC_WOMEN, CEC_NOTE, CORE_LEADERSHIP_CRITERIA, clauseBody } from '@/content/aboutTnr';
import ExecutiveCard from '@/components/site/ExecutiveCard';
import { useLeadership } from '@/components/site/useLeadership';

export default function ExecutiveCommitteePage() {
  const { executive, loading } = useLeadership();
  return (
    <DocPage eyebrow="Governance" title="Central Executive Committee"
      lead="The principal executive body of TNR."
      source="TNR Governance Handbook — Constitution Articles VIII, XI and XII, and Chapter 4, Sections 4.2–4.3.">

      <Section title="Role"><P>{CEC_ROLE}</P></Section>

      <Section title="Committee Members">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading
            ? [0, 1, 2].map(i => (
                <div key={i} aria-hidden="true"
                  className="h-[340px] rounded-tnr-lg border border-gray-100 bg-white/60 animate-pulse" />
              ))
            : executive.map((m, i) => <ExecutiveCard key={m.slug} member={m} index={i} />)}
        </div>
      </Section>

      <Section title="Composition">
        <P>The CEC shall comprise the following positions:</P>
        {[['Elected Office-bearers', CEC_ELECTED, 0], ['Appointed Office-bearers', CEC_APPOINTED, CEC_ELECTED.length]].map(([label, list, offset]) => (
          <div key={label} className="mb-5">
            <h3 className="mb-2.5 text-[13px] font-black uppercase tracking-wide" style={{ color: C.deep }}>{label}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {list.map((p, i) => (
                <div key={p} className="rounded-xl border border-gray-200 p-4 flex items-center gap-3">
                  <span className="shrink-0 w-7 h-7 rounded-lg grid place-items-center text-[12px] font-black text-white"
                    style={{ background: C.green }}>{offset + i + 1}</span>
                  <span className="font-bold text-[15px]" style={{ color: C.deep }}>{p}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
        <P>{CEC_WOMEN}</P>
        <div className="mt-5"><Callout label="Note">{CEC_NOTE}</Callout></div>
      </Section>

      <Section title="Core Leadership Criteria">
        <P>To be eligible for any position in the CEC, a person must:</P>
        <TickList items={CORE_LEADERSHIP_CRITERIA} />
      </Section>

      <Section title="Meetings and Quorum">
        <TickList items={['2.11.1', '2.11.3', '2.11.4', '2.11.5'].map(clauseBody)} />
      </Section>

      <Section title="Terms of Office">
        <TickList items={['2.12.9', '2.12.13', '2.12.14'].map(clauseBody)} />
      </Section>
    </DocPage>
  );
}
