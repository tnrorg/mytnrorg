import { notFound } from 'next/navigation';
import { INITIATIVES, initiativeBySlug } from '@/lib/initiatives';
import InitiativeView from '@/components/initiatives/InitiativeView';

export function generateStaticParams() {
  return INITIATIVES.map(i => ({ slug: i.slug }));
}

export async function generateMetadata(props) {
  const { slug } = await props.params;
  const i = initiativeBySlug(slug);
  if (!i) return {};
  return {
    title: `${i.title} — TNR Initiatives`,
    description: i.tagline,
    alternates: { canonical: `/initiatives/${i.slug}` },
  };
}

export default async function InitiativePage(props) {
  const { slug } = await props.params;
  if (!initiativeBySlug(slug)) notFound();
  return <InitiativeView slug={slug} />;
}
