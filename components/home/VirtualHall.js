'use client';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Clock, Video, Radio } from 'lucide-react';
import useRefreshOnFocus from '@/components/site/useRefreshOnFocus';
import { useMemberSession } from '@/components/site/memberSession';
import { SectionHeading, Reveal, RevealGroup, RevealItem } from '@/components/ui';
import { COLORS, FONT } from '@/lib/design/tokens';
import { fmtMeetingTime, TNR_TZ } from '@/lib/meetings';
import { meetingHref, durationText } from '@/lib/meetingsPublic';

/* Virtual Hall on the home page — the upcoming and live TNR meetings.
 *
 * An announcement, not a door: each card says what, when and how long, and
 * clicking it takes a signed-in member to My Meetings (where Join is) and
 * anyone else to sign in first, then back to My Meetings. Who may actually
 * enter is still decided by invitation, waiting room and passcode.
 *
 * Renders NOTHING when no meeting is coming up, like every other optional
 * home section.
 */
const dayParts = (iso) => {
  const d = new Date(iso);
  const part = (o) => d.toLocaleString('en-GB', { ...o, timeZone: TNR_TZ });
  return { day: part({ day: 'numeric' }), month: part({ month: 'short' }), weekday: part({ weekday: 'short' }) };
};

export default function VirtualHall() {
  const [rows, setRows] = useState(null);
  const me = useMemberSession();          // undefined = still checking
  const href = meetingHref(!!me);

  const load = useCallback(() => {
    fetch('/api/public/meetings', { cache: 'no-store' })
      .then(r => r.json())
      .then(j => setRows(j?.ok ? (j.meetings || []) : []))
      .catch(() => setRows([]));
  }, []);
  useEffect(() => { load(); }, [load]);
  useRefreshOnFocus(load);

  if (!rows?.length) return null;
  const shown = rows.slice(0, 6);

  return (
    <section id="virtual-hall" aria-label="Virtual Hall — upcoming meetings" className="max-w-tnr-wide mx-auto w-full px-4 py-14" style={FONT}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading eyebrow="Virtual Hall" title="Upcoming Meetings"
          lead="TNR meetings, seminars and trainings held online. Members join from My Meetings." />
        <Reveal delay={0.3}>
          <a href={href}
            className="group inline-flex items-center gap-1.5 rounded-tnr px-5 py-2.5 text-sm font-bold
              transition-colors duration-micro hover:bg-[rgba(23,107,73,.14)]"
            style={{ background: 'rgba(23,107,73,.08)', color: COLORS.green700 }}>
            {me ? 'My Meetings' : 'Member sign in'}
            <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true"
              className="transition-transform duration-micro group-hover:translate-x-0.5" />
          </a>
        </Reveal>
      </div>

      <RevealGroup className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(m => {
          const live = m.status === 'live';
          const p = dayParts(m.scheduled_at);
          return (
            <RevealItem key={m.id}>
              <a href={href} aria-label={`${m.title} — ${live ? 'live now' : fmtMeetingTime(m.scheduled_at)}. ${me ? 'Open My Meetings' : 'Sign in to join'}`}
                className="tnr-pop group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-tnr-flat">
                <div className="flex gap-4 p-5">
                  <div className="grid h-[72px] w-[64px] shrink-0 place-items-center rounded-xl text-center text-white"
                    style={{ background: `linear-gradient(150deg, ${COLORS.green700}, ${COLORS.green950})` }}>
                    <div className="leading-none">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/70">{p.weekday}</div>
                      <div className="mt-1 text-[24px] font-black">{p.day}</div>
                      <div className="mt-0.5 text-[11px] font-bold uppercase" style={{ color: COLORS.gold400 }}>{p.month}</div>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-extrabold uppercase tracking-wide">
                      {live ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-red-700">
                          <Radio size={12} aria-hidden="true" className="animate-pulse" /> Live now
                        </span>
                      ) : (
                        <span className="rounded-full px-2 py-0.5" style={{ background: 'rgba(23,107,73,.08)', color: COLORS.green700 }}>
                          {m.type}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 line-clamp-2 text-[16.5px] font-black leading-snug group-hover:underline" style={{ color: COLORS.green900 }}>
                      {m.title}
                    </h3>
                    <p className="mt-1.5 flex items-start gap-1.5 text-[13px] text-gray-600">
                      <Clock size={14} className="mt-[2px] shrink-0" aria-hidden="true" />
                      <span>{fmtMeetingTime(m.scheduled_at)} · {durationText(m.duration_minutes)}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-auto flex items-center gap-2 border-t border-gray-100 px-5 py-3 text-[13px] font-bold" style={{ color: COLORS.green700 }}>
                  <Video size={15} aria-hidden="true" />
                  {me ? (live ? 'Join from My Meetings' : 'Open in My Meetings') : 'Sign in to join'}
                  <ArrowRight size={14} aria-hidden="true" className="ml-auto transition-transform duration-micro group-hover:translate-x-0.5" />
                </div>
              </a>
            </RevealItem>
          );
        })}
      </RevealGroup>
    </section>
  );
}
