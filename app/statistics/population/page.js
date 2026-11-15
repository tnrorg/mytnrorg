import StatsShell from '@/components/stats/StatsShell';
import PopulationDashboard from '@/components/population/PopulationDashboard';
import { getPublishedPopulation } from '@/lib/populationServer';
import { derive, disclaimer, attribution, fmtInt, CLASSIFICATIONS } from '@/lib/population';

/* Roundu population statistics — /statistics/population
 *
 * A server component, so the figures, the table and the answers below are in
 * the HTML a search engine or an AI assistant reads, not painted in later by
 * JavaScript. The interactive dashboard hydrates on top of the same data.
 *
 * Every description of these figures — the title, the meta description, the
 * structured data, the FAQ — calls them what they are: 2026 PROJECTIONS from
 * the TNR Roundu GIS Atlas, not census results.
 */

export const revalidate = 300;

const URL_PATH = '/statistics/population';

export const metadata = {
  title: 'Roundu Population Statistics 2026 | TNR GIS Atlas',
  description:
    "Explore Roundu's 2026 projected population distribution, Union Council statistics, population density, " +
    'settlement counts and GIS information from the TNR Roundu GIS Atlas.',
  alternates: { canonical: URL_PATH },
  openGraph: {
    title: 'Roundu Population Statistics 2026 — Projections | TNR GIS Atlas',
    description: '2026 projected population of Roundu’s nine Union Councils, with density, area and settlement counts. Projections based on historical census data — not an official census count.',
    url: URL_PATH,
    type: 'website',
  },
};

async function load() {
  try { return await getPublishedPopulation(); }
  catch { return { dataset: null, figures: [], history: [] }; }
}

/* Plain-language answers to the questions people actually ask. Built from the
   published figures, so they can never quote a different number. */
function faq(ds, rows, totals) {
  if (!ds || !rows.length) return [];
  const isProj = ds.classification === 'projection';
  const kind = isProj ? 'projected' : CLASSIFICATIONS[ds.classification]?.badge.toLowerCase();
  const byPop = [...rows].sort((a, b) => b.population - a.population);
  const byDen = [...rows].filter(r => r.density_shown !== null).sort((a, b) => b.density_shown - a.density_shown);
  const list = byPop.map(r => `${r.source_uc_name} ${fmtInt(r.population)}`).join(', ');
  const qa = [
    [`What is the population of Roundu?`,
      `The ${ds.title} ${isProj ? 'projects' : 'records'} a population of about ${fmtInt(totals.population)} for Roundu in ${ds.reference_year}, across ${rows.length} Union Councils. ${disclaimer(ds)}`],
    [`What is the population of each Union Council in Roundu?`,
      `${ds.reference_year} ${kind} population by Union Council: ${list}.`],
    [`What is the population density of Roundu?`,
      totals.density
        ? `About ${Math.round(totals.density)} people per km² over a mapped area of ${fmtInt(totals.area_km2)} km². ${byDen[0]?.source_uc_name} is the densest Union Council (about ${fmtInt(byDen[0]?.density_shown)} per km²) and ${byDen.at(-1)?.source_uc_name} the least dense (about ${fmtInt(byDen.at(-1)?.density_shown)} per km²). Density is population divided by mapped Union Council area, not the density inside settlements.`
        : null],
    [`How many settlements are mapped in Roundu?`,
      totals.settlements !== null ? `The ${ds.title} records ${totals.settlements} settlements across Roundu's ${rows.length} Union Councils.` : null],
    [`Are these official census figures?`,
      isProj
        ? `No. They are ${ds.reference_year} projections based on historical census data, prepared${ds.prepared_by ? ` by ${ds.prepared_by}` : ''} for ${ds.source_organization}. They are not an official census count.`
        : `${disclaimer(ds)} ${attribution(ds)}`],
  ];
  return qa.filter(([, a]) => a);
}

export default async function PopulationPage() {
  const data = await load();
  const ds = data.dataset;
  const { rows, totals } = derive(data.figures || []);
  const answers = faq(ds, rows, totals);

  /* Structured data. A Dataset that says it is a projection in its name, its
     description and its measurement technique — never "census". */
  const ld = ds ? [
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: `Roundu ${ds.reference_year} ${CLASSIFICATIONS[ds.classification]?.long} by Union Council`,
      description: `${disclaimer(ds)} ${ds.reference_year} ${CLASSIFICATIONS[ds.classification]?.long.toLowerCase()} for the ${rows.length} Union Councils of Roundu, Gilgit-Baltistan, with mapped area, population density and recorded settlements. ${attribution(ds)}`,
      url: `https://www.mytnr.org${URL_PATH}`,
      temporalCoverage: String(ds.reference_year),
      spatialCoverage: { '@type': 'Place', name: 'Roundu Sub-Division, Skardu District, Gilgit-Baltistan, Pakistan' },
      creator: [
        ...(ds.prepared_by ? [{ '@type': 'Person', name: ds.prepared_by }] : []),
        { '@type': 'Organization', name: ds.source_organization, url: 'https://www.mytnr.org' },
      ],
      measurementTechnique: ds.methodology,
      variableMeasured: [
        `${CLASSIFICATIONS[ds.classification]?.long} (${ds.reference_year})`,
        'Mapped Union Council area (km²)', 'Population density (people per km²)', 'Recorded settlements',
      ],
      isAccessibleForFree: true,
      ...(ds.published_at ? { datePublished: ds.published_at.slice(0, 10) } : {}),
    },
    answers.length && {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: answers.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ].filter(Boolean) : [];

  return (
    <StatsShell
      title="Roundu Population Statistics"
      lead={ds
        ? `${ds.reference_year} ${CLASSIFICATIONS[ds.classification]?.long.toLowerCase()} for Roundu’s ${rows.length} Union Councils — population, density, area and settlements from the ${ds.title}.`
        : 'Population figures for Roundu’s Union Councils.'}
    >
      {ld.length > 0 && (
        <script type="application/ld+json"
          // JSON.stringify output with "<" escaped cannot close the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      )}

      <PopulationDashboard initial={data} />

      {answers.length > 0 && (
        <section aria-labelledby="pop-faq" className="rounded-tnr-lg bg-white border border-[rgba(200,154,43,.35)] p-5 sm:p-6">
          <h2 id="pop-faq" className="text-lg sm:text-xl font-extrabold text-[#0A3D2C]">Questions about Roundu’s population</h2>
          <div className="mt-3 divide-y divide-[#EEF2EF]">
            {answers.map(([q, a]) => (
              <div key={q} className="py-3">
                <h3 className="font-bold text-[14px] text-[#0A3D2C]">{q}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-[#17211C]">{a}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </StatsShell>
  );
}
