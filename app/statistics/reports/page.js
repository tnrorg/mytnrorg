'use client';
import { ArrowRight, Users, GraduationCap, Briefcase, FolderKanban, Map, BarChart3, BookOpen, HeartPulse, Mountain, Vote } from 'lucide-react';
import DocPage, { Section, P, C } from '@/components/site/DocPage';

/* Interactive Reports — every live dashboard on the site in one place. Each
   card opens an existing page; nothing here computes figures of its own. */
const GROUPS = [
  { title: 'TNR Membership', items: [
    { href: '/statistics', icon: BarChart3, title: 'TNR Membership in Numbers', text: 'Every membership breakdown in one place: education, professions, union councils, villages and gender.' },
    { href: '/members', icon: Users, title: 'Members Analytics', text: 'Our members — the public member directory.' },
    { href: '/statistics/education', icon: GraduationCap, title: 'Education Statistics', text: 'Education levels and fields of study of TNR members.' },
    { href: '/statistics/employment', icon: Briefcase, title: 'Employment Statistics', text: 'What TNR members do: positions, professions and sectors.' },
  ]},
  { title: 'Roundu', items: [
    { href: '/statistics/population', icon: Map, title: 'Population', text: 'Population of Roundu by union council, with the map and reports.' },
    { href: '/statistics/projects', icon: FolderKanban, title: 'Projects Statistics', text: 'Development schemes recorded for Roundu: approval stage, cost and progress, village by village.' },
    { href: '/statistics/literacy', icon: BookOpen, title: 'Literacy Rate', text: 'Literacy figures from official sources, as they are verified.' },
    { href: '/statistics/health', icon: HeartPulse, title: 'Health Statistics', text: 'Health facilities and indicators from official sources.' },
    { href: '/statistics/tourism', icon: Mountain, title: 'Tourism Statistics', text: 'Visitors, sites and tourism figures from official sources.' },
  ]},
  { title: 'Elections', items: [
    { href: '/dashboard', icon: Vote, title: 'Live Election Dashboard', text: 'Live progress while a TNR election is running.' },
    { href: '/results', icon: BarChart3, title: 'Election Results', text: 'Published results of TNR elections.' },
  ]},
];

export default function ReportsPage() {
  return (
    <DocPage eyebrow="Roundu Statistics" title="Interactive Reports"
      lead="Every live TNR dashboard and statistics report, in one place." source={false}>
      <P>Each report reads the latest published records when you open it. Statistics about Roundu name their source on the report itself.</P>
      {GROUPS.map(g => (
        <Section key={g.title} title={g.title}>
          <ul className="grid gap-4 sm:grid-cols-2">
            {g.items.map(({ href, icon: Icon, title, text }) => (
              <li key={href}>
                <a href={href} className="tnr-pop group flex h-full gap-4 rounded-2xl border border-gray-200 bg-white p-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: 'rgba(23,107,73,.08)', color: C.green }}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-black group-hover:underline" style={{ color: C.deep }}>{title}</span>
                    <span className="mt-1 block text-[13.5px] leading-relaxed text-gray-600">{text}</span>
                    <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold" style={{ color: C.green }}>Open report <ArrowRight size={13} aria-hidden="true" /></span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </DocPage>
  );
}
