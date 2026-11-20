'use client';
import { useEffect, useState } from 'react';
import { ChevronDown, ArrowRight, Clock } from 'lucide-react';
import DocPage, { Section, P, C } from '@/components/site/DocPage';
import { sitePageBySlug, effectivePage, blocks } from '@/lib/sitePages';

/* One page from Admin → Website Content → Site Pages.
 *
 * Shows the admin's published text; until there is one, the built-in default
 * for the pages about this website (Help, Privacy, Terms, Accessibility), or
 * an honest "being prepared" note with links to related pages. Never a
 * placeholder that reads like real information.
 */

/* Where to send a reader while a page is still being prepared. Existing pages only. */
const RELATED = {
  history: [['About TNR', '/about'], ['Vision & Mission', '/about/vision-mission'], ['Constitution', '/about/constitution']],
  'previous-leadership': [['Central Executive Committee', '/about/executive-committee'], ['Advisory Council', '/about/advisory-council'], ['Office Bearers', '/about/office-bearers']],
  literacy: [['Education Statistics', '/statistics/education'], ['Population', '/statistics/population'], ['Interactive Reports', '/statistics/reports']],
  health: [['Health Awareness initiative', '/initiatives/health'], ['Population', '/statistics/population'], ['Interactive Reports', '/statistics/reports']],
  tourism: [['Population', '/statistics/population'], ['Projects Statistics', '/statistics/projects'], ['Interactive Reports', '/statistics/reports']],
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/* "(/membership/apply)" in stored text becomes a link. Nothing else is
   interpreted, so admin text can never become HTML. */
function Linked({ text }) {
  const parts = String(text || '').split(/\((\/[A-Za-z0-9\-/#?=&._]*)\)/);
  return parts.map((part, i) => (i % 2
    ? <a key={i} href={part} className="font-semibold underline underline-offset-2" style={{ color: C.green }}>({part})</a>
    : <span key={i}>{part}</span>));
}

function Body({ text }) {
  return blocks(text).map((b, i) => {
    if (b.type === 'h') return <h2 key={i} className="mt-9 mb-3 text-xl font-black" style={{ color: C.deep }}>{b.text}</h2>;
    if (b.type === 'ul') return (
      <ul key={i} className="mb-5 space-y-2.5">
        {b.items.map((t, k) => (
          <li key={k} className="flex gap-3 text-[15px] leading-[1.75] text-gray-700">
            <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: C.gold }} />
            <span><Linked text={t} /></span>
          </li>
        ))}
      </ul>
    );
    return <P key={i}><Linked text={b.text} /></P>;
  });
}

function Timeline({ items }) {
  return (
    <ol className="relative ml-2 border-l-2 pl-7" style={{ borderColor: '#E3E8E5' }}>
      {items.map((it, i) => (
        <li key={i} className="relative mb-8 last:mb-0">
          <span aria-hidden="true" className="absolute -left-[37px] top-1 grid h-4 w-4 place-items-center rounded-full border-2 bg-white" style={{ borderColor: C.gold }} />
          {it.year && <div className="text-[12px] font-black uppercase tracking-[.16em]" style={{ color: C.gold }}>{it.year}</div>}
          <h3 className="mt-1 text-[17px] font-black" style={{ color: C.deep }}>{it.title}</h3>
          {it.text && <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed text-gray-700">{it.text}</p>}
        </li>
      ))}
    </ol>
  );
}

const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

function People({ items }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {items.map((it, i) => (
        <li key={i} className="flex gap-4 rounded-2xl border border-gray-200 bg-white p-4">
          {it.photo_url
            ? <img src={it.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
            : <div aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-xl text-lg font-black text-white" style={{ background: C.deep }}>{initials(it.name)}</div>}
          <div className="min-w-0">
            <div className="font-black text-[16px]" style={{ color: C.deep }}>{it.name}</div>
            {it.designation && <div className="text-[13.5px] font-semibold text-gray-700">{it.designation}</div>}
            {it.term && <div className="mt-0.5 text-[12.5px] font-bold" style={{ color: '#7A5D10' }}>{it.term}</div>}
            {it.note && <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-600">{it.note}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Figures({ items }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it, i) => (
        <li key={i} className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="text-[1.9rem] font-black leading-none" style={{ color: C.deep }}>{it.value || '—'}</div>
          <div className="mt-2 text-[14px] font-bold text-gray-800">{it.label}{it.year ? <span className="font-semibold text-gray-500"> · {it.year}</span> : null}</div>
          {it.source && <div className="mt-2 text-[12px] leading-snug text-gray-500">Source: {it.source}</div>}
        </li>
      ))}
    </ul>
  );
}

function Faq({ items }) {
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <details key={i} className="group rounded-2xl border border-gray-200 bg-white open:shadow-sm">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 p-5 text-[15.5px] font-black [&::-webkit-details-marker]:hidden" style={{ color: C.deep }}>
            <span>{it.q}</span>
            <ChevronDown size={18} aria-hidden="true" className="mt-0.5 shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="-mt-1 px-5 pb-5 text-[15px] leading-relaxed text-gray-700"><Linked text={it.a} /></div>
        </details>
      ))}
    </div>
  );
}

const ITEMS = { timeline: Timeline, people: People, figures: Figures, faq: Faq };

export default function SitePageView({ slug }) {
  const def = sitePageBySlug(slug);
  // First paint: the built-in version (default or empty). Replaced by the
  // server's answer, which includes anything an admin has published.
  const [page, setPage] = useState(() => effectivePage(slug, null));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`/api/public/site-pages/${slug}`, { cache: 'no-store' })
      .then(r => r.json())
      .then(j => { if (j?.ok && j.page) setPage(p => ({ ...p, ...j.page })); })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [slug]);

  const items = Array.isArray(page.items) ? page.items : [];
  const List = ITEMS[def.kind];
  const empty = !page.intro && !page.body && !items.length;

  return (
    <DocPage eyebrow={def.eyebrow} title={def.title} lead={def.lead} source={false}>
      {page.intro && <p className="mb-8 text-[17px] leading-relaxed text-gray-800">{page.intro}</p>}

      {page.body && <Section><Body text={page.body} /></Section>}

      {List && items.length > 0 && <Section><List items={items} /></Section>}

      {empty && loaded && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[12px] font-black uppercase tracking-[.18em]" style={{ color: C.gold }}>
            <Clock size={14} aria-hidden="true" /> Being prepared
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-gray-700">
            {def.kind === 'figures'
              ? 'TNR publishes figures here only once they have been checked against official sources. They will appear on this page as soon as they are verified.'
              : 'This page is being written by TNR and will be published here shortly.'}
          </p>
          {RELATED[slug] && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {RELATED[slug].map(([label, href]) => (
                <li key={href}>
                  <a href={href} className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-bold hover:bg-gray-100" style={{ color: C.green }}>
                    {label} <ArrowRight size={13} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {page.source === 'admin' && page.updated_at && (
        <p className="mt-10 text-[13px] text-gray-500">Last updated {fmtDate(page.updated_at)}.</p>
      )}
      {!empty && (
        <p className="mt-4 text-[13px] text-gray-500">
          Questions about this page? <a href="/contact" className="font-semibold underline" style={{ color: C.green }}>Contact TNR</a>.
        </p>
      )}
    </DocPage>
  );
}
