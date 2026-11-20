'use client';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import DocPage, { Section, P, TickList, C } from '@/components/site/DocPage';
import { CONSTITUTION, ADC_DUTIES } from '@/content/aboutTnr';

/* Election Committee — the members are the ones an admin keeps in
   Admin → Election Committee (committee_members, also shown on the home
   page); the rules come from the Constitution. Nothing here is invented. */
const ELECTIONS = CONSTITUTION.find(a => a.article === 'Article X');
const ADC_ELECTION_DUTY = ADC_DUTIES.find(t => /Election Committee/.test(t));
const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export default function ElectionCommitteePage() {
  const [members, setMembers] = useState(null);
  useEffect(() => {
    fetch('/api/public/committee', { cache: 'no-store' }).then(r => r.json())
      .then(j => setMembers(j?.ok ? j.members || [] : [])).catch(() => setMembers([]));
  }, []);

  return (
    <DocPage eyebrow="Leadership" title="Election Committee"
      lead="The committee that administers TNR elections on behalf of the Advisory Council.">
      <Section title="Members">
        {members === null && <P>Loading…</P>}
        {members && !members.length && (
          <P>The members of the Election Committee will be listed here once the committee has been announced.</P>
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

      <Section title="Mandate">
        {ADC_ELECTION_DUTY && <P>The Advisory Council may {ADC_ELECTION_DUTY.charAt(0).toLowerCase() + ADC_ELECTION_DUTY.slice(1)}</P>}
        <TickList items={ELECTIONS.clauses.map(([n, t]) => `${n} — ${t}`)} />
      </Section>

      <a href="/election-portal" className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14px] font-bold text-white" style={{ background: C.green }}>
        Go to the Election Portal <ArrowRight size={16} aria-hidden="true" />
      </a>
    </DocPage>
  );
}
