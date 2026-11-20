'use client';
import { useEffect, useState } from 'react';
import {
  ArrowRight, CalendarDays, MapPin, ExternalLink, Users, CheckCircle2, Briefcase, ChevronRight, FolderKanban,
} from 'lucide-react';
import SiteNav from '@/components/site/SiteNav';
import SiteFooter from '@/components/site/SiteFooter';
import { initiativeBySlug, paragraphs } from '@/lib/initiatives';
import { money } from '@/lib/projects';
import { iconFor } from './icons';

const mont = { fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' };
const fmt = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/* One initiative's page. Everything on it is either written by an admin
   (Admin → Website Content → Initiatives) or read from records TNR already
   keeps. Where a part has no content yet it says so plainly, rather than
   showing placeholder text that reads like real information. */
export default function InitiativeView({ slug }) {
  const def = initiativeBySlug(slug);
  const [d, setD] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(`/api/public/initiatives/${slug}`, { cache: 'no-store' }).then(r => r.json())
      .then(j => (j?.ok ? setD(j) : setFailed(true))).catch(() => setFailed(true));
  }, [slug]);

  const i = d?.initiative || { title: def.title, tagline: def.tagline, focus: [], about: '' };
  const Icon = iconFor(def.icon);
  const about = paragraphs(i.about);

  return (
    <main id="main" className="light-page flex min-h-screen flex-col bg-[#F5F7F6]" style={mont}>
      <SiteNav />

      {/* Hero */}
      <section className="relative overflow-hidden" style={{ background: 'linear-gradient(160deg,#0E5138 0%,#063D2B 100%)' }}>
        {i.cover_url && (
          <>
            <img src={i.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg,rgba(6,61,43,.95),rgba(6,61,43,.6))' }} />
          </>
        )}
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] font-semibold text-white/70">
            <a href="/initiatives" className="hover:text-white">Initiatives</a>
            <ChevronRight size={14} aria-hidden="true" />
            <span className="text-white" aria-current="page">{i.title}</span>
          </nav>
          <div className="mt-5 flex items-start gap-4">
            <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10 text-[#E8C976] ring-1 ring-white/15 sm:grid">
              <Icon size={26} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[2rem] font-black leading-tight text-white sm:text-[2.6rem]">{i.title}</h1>
              <p className="mt-2 max-w-2xl text-[15.5px] leading-relaxed text-white/80">{i.tagline}</p>
            </div>
          </div>
          {d && (
            <ul className="mt-6 flex flex-wrap gap-2 text-[13px] font-bold">
              {d.interested > 0 && (
                <li className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white ring-1 ring-white/15">
                  <Users size={14} className="text-[#E8C976]" aria-hidden="true" />
                  {d.interested} member{d.interested === 1 ? '' : 's'} want{d.interested === 1 ? 's' : ''} to help here
                </li>
              )}
              <li className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white ring-1 ring-white/15">
                <CalendarDays size={14} className="text-[#E8C976]" aria-hidden="true" />
                {d.activities.length ? `${d.activities.length} ${d.activities.length === 1 ? 'activity' : 'activities'}` : 'No activities published yet'}
              </li>
              {d.opportunities.length > 0 && (
                <li className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white ring-1 ring-white/15">
                  <Briefcase size={14} className="text-[#E8C976]" aria-hidden="true" />
                  {d.opportunities.length} open opportunit{d.opportunities.length === 1 ? 'y' : 'ies'}
                </li>
              )}
            </ul>
          )}
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-8">
          {failed && (
            <p className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-[14px] text-gray-600">
              This page could not load its latest details. Please try again shortly.
            </p>
          )}

          {/* About */}
          <section aria-labelledby="about-h" className="rounded-2xl border border-gray-100 bg-white p-6 sm:p-8">
            <h2 id="about-h" className="text-[1.3rem] font-black text-[#063D2B]">About this initiative</h2>
            {about.length ? (
              <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-[#2D3B34]">
                {about.map((p, k) => <p key={k}>{p}</p>)}
              </div>
            ) : (
              <p className="mt-3 text-[15px] leading-relaxed text-gray-600">
                {d ? 'A full description of this initiative will be published here soon.' : 'Loading…'}
              </p>
            )}
            {i.focus?.length > 0 && (
              <>
                <h3 className="mt-7 text-[15px] font-black text-[#063D2B]">What we do</h3>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {i.focus.map((f, k) => (
                    <li key={k} className="flex gap-2.5 rounded-xl bg-[#F6F8F7] px-3.5 py-3 text-[14px] leading-snug text-[#24352D]">
                      <CheckCircle2 size={18} className="mt-[1px] shrink-0 text-[#0B6B4F]" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* Activities */}
          <section id="activities" aria-labelledby="act-h" className="scroll-mt-28">
            <h2 id="act-h" className="text-[1.3rem] font-black text-[#063D2B]">Activities</h2>
            {d && !d.activities.length ? (
              <p className="mt-3 rounded-2xl border border-dashed border-gray-200 bg-white px-5 py-6 text-[14.5px] text-gray-600">
                No activities have been published for this initiative yet. Programmes, events and drives will appear here as they happen.
              </p>
            ) : (
              <ol className="mt-4 space-y-4">
                {(d?.activities || []).map(a => (
                  <li key={a.id} className="overflow-hidden rounded-2xl border border-gray-100 bg-white sm:flex">
                    {a.image_url && (
                      <img src={a.image_url} alt="" loading="lazy" className="h-48 w-full object-cover sm:h-auto sm:w-56 sm:shrink-0" />
                    )}
                    <div className="min-w-0 p-5">
                      <p className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-bold text-[#8A6A12]">
                        {a.activity_date && <span className="inline-flex items-center gap-1"><CalendarDays size={13} aria-hidden="true" />{fmt(a.activity_date)}</span>}
                        {a.location && <span className="inline-flex items-center gap-1"><MapPin size={13} aria-hidden="true" />{a.location}</span>}
                      </p>
                      <h3 className="mt-1 text-[17px] font-black text-[#15231D]">{a.title}</h3>
                      {a.description && <p className="mt-1.5 whitespace-pre-line text-[14.5px] leading-relaxed text-gray-600">{a.description}</p>}
                      {a.link_url && (
                        <a href={a.link_url} target="_blank" rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-bold text-[#0B6B4F] hover:underline">
                          More details <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Projects & Impact: the published development projects */}
          {def.showsProjects && d?.projects && (
            <section aria-labelledby="proj-h">
              <div className="flex items-end justify-between gap-3">
                <h2 id="proj-h" className="text-[1.3rem] font-black text-[#063D2B]">Development projects</h2>
                <a href="/statistics/projects" className="inline-flex items-center gap-1 text-[13.5px] font-bold text-[#0B6B4F] hover:underline">
                  All projects <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>
              {d.projects.stats.total ? (
                <>
                  <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Stat label="Projects recorded" value={d.projects.stats.total} />
                    <Stat label="Approved cost" value={money(d.projects.stats.approvedCost)} />
                    {d.projects.stats.byStatus.slice(0, 2).map(s => <Stat key={s.key} label={s.label} value={s.count} />)}
                  </ul>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {d.projects.projects.map(p => (
                      <li key={p.id} className="rounded-2xl border border-gray-100 bg-white p-4">
                        <p className="text-[12px] font-bold uppercase tracking-[.12em] text-[#8A6A12]">{[p.union_council, p.year].filter(Boolean).join(' · ')}</p>
                        <p className="mt-0.5 font-bold text-[#15231D]">{p.title}</p>
                        {p.summary && <p className="mt-1 line-clamp-2 text-[13.5px] text-gray-600">{p.summary}</p>}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-3 rounded-2xl border border-dashed border-gray-200 bg-white px-5 py-6 text-[14.5px] text-gray-600">
                  No development projects have been published yet.
                </p>
              )}
            </section>
          )}

          {/* Open opportunities in this area */}
          {d?.opportunities?.length > 0 && (
            <section aria-labelledby="opp-h">
              <div className="flex items-end justify-between gap-3">
                <h2 id="opp-h" className="text-[1.3rem] font-black text-[#063D2B]">Open opportunities</h2>
                <a href="/opportunities" className="inline-flex items-center gap-1 text-[13.5px] font-bold text-[#0B6B4F] hover:underline">
                  All opportunities <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {d.opportunities.map(o => (
                  <li key={o.id}>
                    <a href="/opportunities" className="block h-full rounded-2xl border border-gray-100 bg-white p-4 hover:border-[#0B6B4F]/30">
                      <p className="text-[11.5px] font-black uppercase tracking-[.14em] text-[#8A6A12]">{o.category}</p>
                      <p className="mt-0.5 font-bold text-[#15231D]">{o.title}</p>
                      <p className="mt-1 text-[13px] text-gray-500">
                        {[o.organization, (o.closes_at || o.deadline) && `Closes ${fmt(o.closes_at || o.deadline)}`].filter(Boolean).join(' · ')}
                      </p>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Side column */}
        <aside className="space-y-5">
          <div className="rounded-2xl p-6 text-white lg:sticky lg:top-28" style={{ background: 'linear-gradient(155deg,#0E5138,#063D2B)' }}>
            <h2 className="text-[1.1rem] font-black">Get involved</h2>
            <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-white/80">
              {i.contact_note || 'Join TNR and choose this area as one you would like to contribute to. The team will be in touch as programmes open.'}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <a href="/membership/apply" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl text-[14.5px] font-black text-[#2E2003]"
                style={{ background: 'linear-gradient(180deg,#F4DC9A,#D4A72C)' }}>
                Become a member <ArrowRight size={15} aria-hidden="true" />
              </a>
              <a href="/contact" className="inline-flex h-11 items-center justify-center rounded-xl text-[14.5px] font-bold text-white ring-1 ring-white/25 hover:bg-white/10">
                Contact TNR
              </a>
            </div>
          </div>
          {d?.others?.length > 0 && (
            <nav aria-label="Other initiatives" className="rounded-2xl border border-gray-100 bg-white p-5">
              <h2 className="text-[13px] font-black uppercase tracking-[.14em] text-[#8A6A12]">Other initiatives</h2>
              <ul className="mt-3 space-y-1">
                {d.others.map(o => {
                  const OI = iconFor(o.icon);
                  return (
                    <li key={o.slug}>
                      <a href={`/initiatives/${o.slug}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[#0B6B4F]/[.05]">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0B6B4F]/[.08] text-[#0B6B4F]"><OI size={16} aria-hidden="true" /></span>
                        <span className="text-[14px] font-bold text-[#24352D]">{o.title}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </aside>
      </div>
      <SiteFooter />
    </main>
  );
}

function Stat({ label, value }) {
  return (
    <li className="rounded-2xl border border-gray-100 bg-white p-4">
      <p className="text-[1.35rem] font-black text-[#063D2B]">{value}</p>
      <p className="text-[12.5px] font-semibold text-gray-500">{label}</p>
    </li>
  );
}
