'use client';
import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import SiteNav from '@/components/site/SiteNav';
import SiteFooter from '@/components/site/SiteFooter';
import { INITIATIVES } from '@/lib/initiatives';
import { iconFor } from '@/components/initiatives/icons';

const mont = { fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' };
const fmt = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/* /initiatives — the six areas of TNR's work. The cards show the built-in
   titles straight away and fill in the admin-written tagline and the count of
   published activities when the API answers. */
export default function InitiativesPage() {
  const [d, setD] = useState(null);
  useEffect(() => {
    fetch('/api/public/initiatives', { cache: 'no-store' }).then(r => r.json())
      .then(j => setD(j?.ok ? j : { initiatives: [], latest: [] }))
      .catch(() => setD({ initiatives: [], latest: [] }));
  }, []);
  const live = Object.fromEntries((d?.initiatives || []).map(i => [i.slug, i]));
  const titleOf = (slug) => INITIATIVES.find(i => i.slug === slug)?.title || '';

  return (
    <main id="main" className="light-page flex min-h-screen flex-col bg-[#F5F7F6]" style={mont}>
      <SiteNav />
      <section className="relative overflow-hidden" style={{ background: 'linear-gradient(160deg,#0E5138 0%,#063D2B 100%)' }}>
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-[11.5px] font-black uppercase tracking-[.22em] text-[#E8C976]">Initiatives</p>
          <h1 className="mt-2 max-w-3xl text-[2rem] font-black leading-tight text-white sm:text-[2.75rem]">What TNR does for Roundu</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/80">
            Six areas where TNR members give their time, skills and expertise — from scholarships and youth
            programmes to welfare, health and development work across our villages.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {INITIATIVES.map(def => {
            const i = live[def.slug] || {};
            const Icon = iconFor(def.icon);
            return (
              <li key={def.slug}>
                <a href={`/initiatives/${def.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-6 shadow-[0_10px_30px_-22px_rgba(6,45,33,.45)]
                    transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-[#0B6B4F]/30
                    hover:shadow-[0_18px_40px_-22px_rgba(6,45,33,.55)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B6B4F]/20">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#0B6B4F]/[.08] text-[#0B6B4F] transition-colors group-hover:bg-[#0B6B4F] group-hover:text-white">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-[17px] font-black text-[#063D2B]">{def.title}</h2>
                  <p className="mt-1.5 flex-1 text-[14px] leading-relaxed text-gray-600">{i.tagline || def.tagline}</p>
                  <span className="mt-5 flex items-center justify-between text-[13px] font-bold">
                    <span className="text-gray-500">
                      {d ? (i.activities ? `${i.activities} ${i.activities === 1 ? 'activity' : 'activities'}` : 'Activities coming soon') : ' '}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#0B6B4F]">
                      Explore <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      {d?.latest?.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
          <h2 className="text-[1.35rem] font-black text-[#063D2B]">Latest activity</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {d.latest.map(a => (
              <li key={a.id}>
                <a href={`/initiatives/${a.initiative_slug}#activities`}
                  className="flex h-full gap-4 rounded-2xl border border-gray-100 bg-white p-4 hover:border-[#0B6B4F]/30">
                  {a.image_url && <img src={a.image_url} alt="" className="h-20 w-24 shrink-0 rounded-xl object-cover" loading="lazy" />}
                  <span className="min-w-0">
                    <span className="text-[11.5px] font-black uppercase tracking-[.14em] text-[#8A6A12]">{titleOf(a.initiative_slug)}</span>
                    <span className="mt-0.5 block font-bold text-[#15231D]">{a.title}</span>
                    <span className="mt-1 flex flex-wrap gap-x-3 text-[12.5px] text-gray-500">
                      {a.activity_date && <span className="inline-flex items-center gap-1"><CalendarDays size={13} aria-hidden="true" />{fmt(a.activity_date)}</span>}
                      {a.location && <span className="inline-flex items-center gap-1"><MapPin size={13} aria-hidden="true" />{a.location}</span>}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto mb-14 w-full max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8"
          style={{ background: 'linear-gradient(150deg,#0E5138,#063D2B)' }}>
          <div>
            <h2 className="text-[1.25rem] font-black text-white">Want to help?</h2>
            <p className="mt-1 text-[14px] text-white/75">Members choose the areas they want to contribute to when they join.</p>
          </div>
          <a href="/membership/apply" className="inline-flex h-12 items-center gap-2 rounded-xl px-6 text-[15px] font-black text-[#2E2003]"
            style={{ background: 'linear-gradient(180deg,#F4DC9A,#D4A72C)' }}>
            Become a member <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
