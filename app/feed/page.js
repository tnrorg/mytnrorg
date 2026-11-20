'use client';
import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { Newspaper, PenLine, Trophy, Briefcase, ArrowRight, Video } from 'lucide-react';
import SiteNav from '@/components/site/SiteNav';
import SiteFooter from '@/components/site/SiteFooter';
import { EmptyState } from '@/components/ui';
import { COLORS, FONT } from '@/lib/design/tokens';
import { FEED_TYPES, FEED_SOURCES, buildFeed } from '@/lib/feed';
import FeedEngagement from '@/components/feed/FeedEngagement';
import { useMemberSession } from '@/components/site/memberSession';
import { meetingHref } from '@/lib/meetingsPublic';

/* ── TNR Feed ─────────────────────────────────────────────────────────────────
 *
 * Everything TNR has published, newest first, in one scrolling list: news and
 * announcements (events and seminars among them), member opinions, success
 * stories, and current scholarship and opportunity notices. The middle tab of
 * the phone's bottom bar opens here.
 *
 * It reads the same public endpoints the individual sections already use and
 * links each item to that section's own page — see lib/feed.js for why that
 * means nothing unapproved can ever appear here.
 *
 * A source that fails to load is simply absent; the rest of the feed still
 * shows. Only if every source fails does the page say so.
 */

const ICON = { news: Newspaper, opinion: PenLine, story: Trophy, opportunity: Briefcase, meeting: Video };

const fmt = (d) => {
  const t = d ? new Date(d) : null;
  return t && !Number.isNaN(t.getTime())
    ? t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

export default function FeedPage() {
  const [responses, setResponses] = useState(null);   // null = loading
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let live = true;
    const entries = Object.entries(FEED_SOURCES);
    Promise.allSettled(entries.map(([, url]) =>
      fetch(url, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null))))
      .then(results => {
        if (!live) return;
        const out = {};
        results.forEach((r, i) => { out[entries[i][0]] = r.status === 'fulfilled' ? r.value : null; });
        setResponses(out);
      });
    return () => { live = false; };
  }, []);

  const items = useMemo(() => (responses ? buildFeed(responses) : []), [responses]);
  const counts = useMemo(() => items.reduce((m, it) => ({ ...m, [it.type]: (m[it.type] || 0) + 1 }), {}), [items]);
  const shown = filter === 'all' ? items : items.filter(it => it.type === filter);
  const allFailed = responses && Object.values(responses).every(v => !v);

  const chips = [{ key: 'all', label: 'All', n: items.length },
    ...FEED_TYPES.filter(t => counts[t.key]).map(t => ({ key: t.key, label: t.plural, n: counts[t.key] }))];

  return (
    <div className="light-page min-h-screen bg-[#F6F8F7]" style={{ color: COLORS.charcoal, ...FONT }}>
      <SiteNav />

      <header className="relative overflow-hidden" style={{ background: '#063D2B' }}>
        <div aria-hidden="true" className="absolute inset-0 opacity-[.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, #fff 1px, transparent 1px)', backgroundSize: '26px 26px' }} />
        <div className="relative max-w-2xl mx-auto px-5 py-10 sm:py-14">
          <div className="text-[11px] font-bold uppercase tracking-[.28em] mb-2" style={{ color: COLORS.gold400 }}>TNR</div>
          <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight">Feed</h1>
          <p className="mt-3 text-white/80 text-[15px] leading-relaxed">
            Upcoming meetings, news, opinions, success stories and opportunities from across TNR.
          </p>
        </div>
      </header>

      <main id="main" className="max-w-2xl mx-auto px-4 py-6 sm:py-10">
        {chips.length > 2 && (
          <div role="tablist" aria-label="Filter the feed"
            className="-mx-4 px-4 mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {chips.map(c => {
              const on = filter === c.key;
              return (
                <button key={c.key} type="button" role="tab" aria-selected={on} onClick={() => setFilter(c.key)}
                  className="shrink-0 rounded-full px-3.5 py-2 text-[12.5px] font-bold border transition-colors"
                  style={on
                    ? { background: COLORS.green800, color: '#fff', borderColor: 'transparent' }
                    : { background: '#fff', color: COLORS.green900, borderColor: '#E3E8E5' }}>
                  {c.label} <span className={on ? 'text-white/70' : 'text-gray-400'}>{c.n}</span>
                </button>
              );
            })}
          </div>
        )}

        {responses === null && (
          <div className="space-y-4" aria-busy="true" aria-label="Loading the feed">
            {[0, 1, 2].map(i => (
              <div key={i} className="rounded-2xl bg-white border border-gray-100 p-4 animate-pulse">
                <div className="h-3 w-24 rounded bg-gray-100" />
                <div className="mt-3 aspect-[16/9] rounded-xl bg-gray-100" />
                <div className="mt-3 h-4 w-3/4 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        )}

        {responses && !shown.length && (
          <EmptyState className="mt-4" icon="📰"
            title={allFailed ? 'The feed could not be loaded' : 'Nothing published yet'}
            message={allFailed ? 'Please check your connection and try again.'
              : 'News, opinions and stories will appear here as soon as they are published.'} />
        )}

        <ul className="space-y-4">
          {shown.map(it => <FeedCard key={it.key} it={it} />)}
        </ul>
      </main>

      <SiteFooter />
    </div>
  );
}

function FeedCard({ it }) {
  const Icon = ICON[it.type] || Newspaper;
  /* A meeting opens My Meetings for a signed-in member, or sign-in first
     (which then returns to My Meetings) for everyone else. */
  const me = useMemberSession();
  const href = it.type === 'meeting' ? meetingHref(!!me) : it.href;
  const cta = it.type === 'meeting' && !me ? 'Sign in to join' : (it.cta || 'Read more');
  return (
    <li>
      {/* tnr-pop--flat: the card still lifts on hover, but does not tilt —
          a card someone is typing a comment into must hold still. */}
      <article className="tnr-pop tnr-pop--flat group overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-tnr-flat">
        <a href={href} className="block focus:outline-none">
          <div className="flex items-center gap-2 px-4 pt-4 text-[11.5px]">
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-extrabold uppercase tracking-wide"
              style={it.live ? { background: '#FEF2F2', color: '#B91C1C' } : { background: 'rgba(23,107,73,.08)', color: COLORS.green700 }}>
              <Icon size={12} strokeWidth={2.4} aria-hidden="true" /> {it.tag}
            </span>
            <span className="ml-auto text-gray-500">{fmt(it.date)}</span>
          </div>

          {it.image && (
            <div className="relative mt-3 mx-4 aspect-[16/9] overflow-hidden rounded-xl bg-gray-100">
              <Image src={it.image} alt="" fill sizes="(max-width: 700px) 100vw, 640px"
                className="tnr-pop-img object-cover" />
            </div>
          )}

          <div className="px-4 pt-3 pb-3">
            <h2 className="text-[17px] font-black leading-snug group-hover:underline" style={{ color: COLORS.green900 }}>
              {it.title}
            </h2>
            {it.text && <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-600 line-clamp-3">{it.text}</p>}
            <div className="mt-3 flex items-center gap-2 text-[12px]">
              {it.by && <span className="truncate font-semibold text-gray-500">{it.by}</span>}
              <span className="ml-auto inline-flex items-center gap-1 font-bold" style={{ color: COLORS.green700 }}>
                {cta} <ArrowRight size={13} strokeWidth={2.5} aria-hidden="true" />
              </span>
            </div>
          </div>
        </a>
        {/* Like · Comment · Share — outside the link above, so its buttons are
            not nested inside it. Same component for every kind of post. */}
        <FeedEngagement item={it} />
      </article>
    </li>
  );
}
