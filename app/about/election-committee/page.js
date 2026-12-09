'use client';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import DocPage, { Section, P, TickList, C } from '@/components/site/DocPage';
import { CONSTITUTION, ELECTORAL_PROCEDURES, HANDBOOK } from '@/content/aboutTnr';

/* Election Commission — the members are the ones an admin keeps in
   Admin → Election Committee (committee_members, also shown on the home
   page); the rules come from the Constitution. Nothing here is invented.

   Handbook v2.1 replaced the Election Committee that the Advisory Council
   could set up with a standing, independent Election Commission (EC) under
   Article VII. The route keeps its old address so existing links still work. */
const COMMISSION = CONSTITUTION.find(a => a.title === 'Election Commission');
const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export default function ElectionCommitteePage() {
  const [members, setMembers] = useState(null);
  useEffect(() => {
    fetch('/api/public/committee', { cache: 'no-store' }).then(r => r.json())
      .then(j => setMembers(j?.ok ? j.members || [] : [])).catch(() => setMembers([]));
  }, []);

  return (
    <DocPage eyebrow="Leadership" title="Election Commission"
      lead="The independent body that conducts elections for all elected positions of TNR."
      source="TNR Governance Handbook — Constitution Article VII, and Chapter 6, Election and Appointment Procedures.">
      <Section title="Members">
        {members === null && <P>Loading…</P>}
        {members && !members.length && (
          <P>The members of the Election Commission will be listed here once the Commission has been announced.</P>
        )}
        {members && members.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2">
            {members.map(m => (
              <li key={m.id} className="flex gap-4 rounded-2xl border border-gray-200 bg-white p-4">
                {m.photo_url
                  ? <img src={m.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  : <div aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-xl text-lg font-black text-white" style={{ background: C.deep }}>{initials(m.full_name)}</div>}
                <div className="min-w-0">
                  <div className="text-[16px] font-black" style={{ color: C.deep }}>{m.full_name}</div>
                  {m.role && <div className="text-[13.5px] font-semibold text-gray-700">{m.role}</div>}
                  {m.bio && <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-600">{m.bio}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Mandate" kicker={`Constitution, ${COMMISSION.article}`}>
        <TickList items={COMMISSION.clauses.map(([n, t]) => `${n} — ${t}`)} />
      </Section>

      <Section title="Election and Appointment Procedures" kicker="Handbook, Chapter 6">
        <P>Open a section to read it. The full text is also in the <a href={HANDBOOK.pdf} className="font-bold underline" style={{ color: C.green }}>Governance Handbook (PDF)</a>.</P>
        <div className="space-y-2.5">
          {ELECTORAL_PROCEDURES.map(s => (
            <details key={s.section} className="rounded-2xl border border-gray-200 bg-white p-4 open:pb-5">
              <summary className="cursor-pointer text-[15px] font-black" style={{ color: C.deep }}>
                <span className="mr-2 tabular-nums" style={{ color: C.green }}>{s.section}</span>{s.title}
              </summary>
              <div className="mt-3 space-y-3">
                {s.clauses.map(([n, t]) => (
                  <div key={n} className="flex gap-3">
                    <span className="w-12 shrink-0 pt-[3px] text-[12px] font-bold tabular-nums" style={{ color: C.green }}>{n}</span>
                    <p className="text-[14.5px] leading-[1.8] text-gray-700">{t}</p>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </Section>

      <a href="/election-portal" className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14px] font-bold text-white" style={{ background: C.green }}>
        Go to the Election Portal <ArrowRight size={16} aria-hidden="true" />
      </a>
    </DocPage>
  );
}
