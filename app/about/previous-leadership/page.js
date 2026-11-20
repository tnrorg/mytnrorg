import SitePageView from '@/components/site/SitePageView';
import { sitePageBySlug } from '@/lib/sitePages';

/* Written in Admin → Website Content → Site Pages (see lib/sitePages.js). */
const def = sitePageBySlug('previous-leadership');
export const metadata = { title: `${def.title} — Tehreek-e-Nojawanan Roundu`, description: def.lead, alternates: { canonical: def.path } };

export default function Page() {
  return <SitePageView slug="previous-leadership" />;
}
