'use client';
import DocPage, { Section, P, Callout, C } from '@/components/site/DocPage';
import { CODE_OF_CONDUCT, CONDUCT_PREAMBLE, CONDUCT_APPLICABILITY, DISCIPLINARY_MEASURES, HANDBOOK } from '@/content/aboutTnr';

/* The Code of Conduct, in full.
 *
 * Version 1 of the Handbook had a one-page Code, and this page summarised it.
 * Version 2.1 has fifteen articles covering harassment, safeguarding, privacy,
 * financial integrity, reporting, procedure and appeals, so the page now shows
 * the text itself, article by article, exactly as the Constitution page does.
 * The four Schedules are forms and are in the PDF. */
const slug = (a) => `section-${a.section.replace('.', '-')}`;

export default function CodeOfConductPage() {
  const toc = [
    { id: 'applicability', title: 'Who It Applies To' },
    ...CODE_OF_CONDUCT.map(a => ({ id: slug(a), kicker: a.article, title: a.title })),
  ];

  return (
    <DocPage toc={toc} eyebrow="Ethics & Conduct" title="Code of Conduct"
      lead="The standards of conduct expected of every person associated with TNR, and how breaches are reported and decided."
      source="TNR Governance Handbook, Part IV — Ethics & Conduct, Chapter 5.">

      <Section><P>{CONDUCT_PREAMBLE}</P></Section>

      <Section title="Who It Applies To" id="applicability">
        <P>{CONDUCT_APPLICABILITY}</P>
        <p className="mb-3 text-[14px] font-semibold text-gray-700">Where a violation is established, the EGC may impose one or more of these measures:</p>
        <div className="flex flex-wrap gap-2">
          {DISCIPLINARY_MEASURES.map(m => (
            <span key={m} className="rounded-xl border border-gray-200 px-3 py-2 text-[13px] font-semibold"
              style={{ color: C.deep }}>{m}</span>
          ))}
        </div>
      </Section>

      {CODE_OF_CONDUCT.map(a => (
        <section key={a.section} id={slug(a)} className="mb-11 scroll-mt-24">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-[.22em]" style={{ color: C.gold }}>{a.article}</div>
          <h2 className="mb-4 text-xl font-black sm:text-2xl" style={{ color: C.deep }}>{a.title}</h2>
          <div className="space-y-3">
            {a.clauses.map(([no, text]) => (
              <div key={no} className="flex gap-3">
                <span className="w-12 shrink-0 pt-[3px] text-[12px] font-bold tabular-nums" style={{ color: C.green }}>{no}</span>
                <p className="text-[15px] leading-[1.85] text-gray-700">{text}</p>
              </div>
            ))}
          </div>
        </section>
      ))}

      <Callout label="Schedules">
        The Oath of Office (Schedule A), the Concern Reporting Form (Schedule B), the Parent or Guardian
        Consent Form (Schedule C) and the Consent for Publication of Photographs of Women (Schedule D)
        are in the <a href={HANDBOOK.pdf} className="font-bold underline" style={{ color: C.green }}>Governance Handbook (PDF)</a>.
      </Callout>
    </DocPage>
  );
}
