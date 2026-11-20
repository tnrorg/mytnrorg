import DocPage, { Section } from '@/components/site/DocPage';
import { NAV, FOOTER_LINKS } from '@/components/site/navConfig';

export const metadata = {
  title: 'Site Map — Tehreek-e-Nojawanan Roundu',
  description: 'Every page on the TNR website, by section.',
  alternates: { canonical: '/site-map' },
};

/* The human-readable site map, generated from the same navigation the header
   uses, so it can never list a page the menu does not (or miss one it does).
   The machine-readable one for search engines is /sitemap.xml (app/sitemap.js). */
export default function SiteMapPage() {
  const sections = NAV.filter(n => n.items?.length);
  return (
    <DocPage eyebrow="TNR" title="Site Map" lead="Every page on the TNR website, by section." source={false}>
      <div className="grid gap-x-10 sm:grid-cols-2">
        {sections.map(n => (
          <Section key={n.label} title={n.label}>
            <ul className="space-y-2">
              {n.items.map(i => (
                <li key={i.href}><a href={i.href} className="text-[15px] font-semibold text-[#176B49] hover:underline">{i.label}</a></li>
              ))}
            </ul>
          </Section>
        ))}
        <Section title="More">
          <ul className="space-y-2">
            {[{ label: 'Home', href: '/' }, { label: 'Feed', href: '/feed' }, ...FOOTER_LINKS].map(i => (
              <li key={i.href}><a href={i.href} className="text-[15px] font-semibold text-[#176B49] hover:underline">{i.label}</a></li>
            ))}
          </ul>
        </Section>
      </div>
    </DocPage>
  );
}
