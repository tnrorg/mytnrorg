'use client';
import { useEffect, useState } from 'react';
import { ArrowRight, HeartHandshake } from 'lucide-react';
import DocPage, { Section, P, C } from '@/components/site/DocPage';
import { CONSTITUTION } from '@/content/aboutTnr';
import { useMemberSession } from '@/components/site/memberSession';

/* Volunteer With TNR — the open volunteer roles an admin has published
   (Admin → Volunteering), and the way in: members apply from the Member
   Portal; everyone else becomes a member first. */
const VOLUNTEER_CLAUSE = CONSTITUTION.find(a => a.article === 'Article III')?.clauses.find(([, t]) => t.startsWith('Volunteers.'));
const PORTAL = '/member/volunteer';

export default function VolunteerPage() {
  const [roles, setRoles] = useState(null);
  const me = useMemberSession();
  useEffect(() => {
    fetch('/api/public/volunteer', { cache: 'no-store' }).then(r => r.json())
      .then(j => setRoles(j?.ok ? j.roles || [] : [])).catch(() => setRoles([]));
  }, []);
  const applyHref = me ? PORTAL : `/member/login?next=${encodeURIComponent(PORTAL)}`;

  return (
    <DocPage eyebrow="Membership" title="Volunteer With TNR"
      lead="Give your time and skills to youth and community work across Roundu." source={false}>
      <Section>
        {VOLUNTEER_CLAUSE && <P>Members who do not hold an elected or appointed position serve as Volunteers of TNR (Constitution, Clause {VOLUNTEER_CLAUSE[0]}). The roles below are open now; members apply from the Member Portal.</P>}
        <div className="flex flex-wrap gap-3">
          <a href={applyHref} className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14px] font-bold text-white" style={{ background: C.green }}>
            {me ? 'Apply in the Member Portal' : 'Members: sign in to apply'} <ArrowRight size={16} aria-hidden="true" />
          </a>
          {!me && (
            <a href="/membership/apply" className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-[14px] font-bold" style={{ borderColor: C.green, color: C.green }}>
              Not a member yet? Join TNR
            </a>
          )}
        </div>
      </Section>

      <Section title="Open Volunteer Roles">
        {roles === null && <P>Loading…</P>}
        {roles && !roles.length && (
          <P>There are no open volunteer roles at the moment. New roles will be listed here as they open — you can also choose the areas you would like to help with when you apply for membership.</P>
        )}
        {roles && roles.length > 0 && (
          <ul className="space-y-4">
            {roles.map(r => (
              <li key={r.id} className="rounded-2xl border border-gray-200 bg-white p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: 'rgba(23,107,73,.08)', color: C.green }}>
                    <HeartHandshake size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    {r.area && <div className="text-[11.5px] font-black uppercase tracking-[.14em]" style={{ color: '#7A5D10' }}>{r.area}</div>}
                    <h3 className="text-[17px] font-black" style={{ color: C.deep }}>{r.title}</h3>
                    {r.description && <p className="mt-1.5 whitespace-pre-line text-[14.5px] leading-relaxed text-gray-700">{r.description}</p>}
                    {r.requirements && <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-gray-600"><strong>Requirements:</strong> {r.requirements}</p>}
                    <a href={applyHref} className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-bold" style={{ color: C.green }}>
                      {me ? 'Apply' : 'Sign in to apply'} <ArrowRight size={13} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </DocPage>
  );
}
