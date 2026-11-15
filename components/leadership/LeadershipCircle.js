'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { executiveHref } from '@/components/site/ExecutiveCard';
import { academicTitle } from '@/lib/membership/options';
import './leadership-circle.css';

/* ── The leadership circle ────────────────────────────────────────────────────
 *
 * One person in the centre, everyone else on a ring around them, joined to the
 * centre by fine gold lines. Built for the Central Executive Committee — the
 * President at the centre — but it takes any list and any rule for who leads,
 * so another body could use it unchanged.
 *
 * WHERE EVERYONE SITS is worked out here, not in the stylesheet: n people are
 * spaced evenly round an ellipse, starting at the top (the most prominent seat
 * after the centre, so the second office — Vice President — lands there), and
 * each gets its position as percentages of the stage. Percentages, so the
 * whole figure scales with the screen without a single number being
 * recalculated, and the lines in the SVG behind it use the same numbers, so a
 * line always meets its card.
 *
 * WHEN A CIRCLE IS THE WRONG SHAPE it is not forced:
 *   • on a phone the ring would be too small to read, so the leader sits at
 *     the top and everyone else follows in a two-column ring-style grid;
 *   • with more than 8 around the centre the cards would touch, so it uses
 *     the same grid at every size;
 *   • with nobody identifiable as the leader it shows them all in that grid
 *     rather than guess who belongs in the middle.
 *
 * MOTION, kept calm: as the section scrolls into view the leader fades up, the
 * lines draw outward, and the others travel out from the centre to their
 * seats one after another. After that, only a very slow drift on each card and
 * a dashed orbit that turns once every few minutes. All of it is switched off
 * for anyone who has asked for reduced motion, and nothing is ever hidden from
 * a browser that runs no JavaScript.
 *
 * DATA: the same records as everywhere else (useLeadership → the leadership
 * table). Each card opens the person's existing profile page.
 */

const MAX_RING = 8;

/* The ring is an ellipse, wider than it is tall, so it uses a wide screen
   without making the section enormous. Radii in % of the stage's width and
   height. */
const RX = 40, RY = 37;

const initials = (s) => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/** The President, by office — "President", not "Vice-President". */
export const isPresident = (m) => /^president$/i.test(clean(m?.designation)) || m?.slug === 'president';

export default function LeadershipCircle({ members = [], isLeader = isPresident, leaderLabel = 'President' }) {
  const leader = useMemo(() => members.find(isLeader) || null, [members, isLeader]);
  const others = useMemo(() => members.filter(m => m !== leader), [members, leader]);
  const ringable = !!leader && others.length > 0 && others.length <= MAX_RING;

  const seats = useMemo(() => others.map((m, i) => {
    const a = (-90 + (360 / others.length) * i) * (Math.PI / 180);
    return { m, x: 50 + RX * Math.cos(a), y: 50 + RY * Math.sin(a) };
  }), [others]);

  /* Entrance: only once the section is actually on screen. `ready` is set on
     mount, so a browser without JavaScript never hides anything. */
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    setReady(true);
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect(); } },
      { rootMargin: '0px 0px -15% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!members.length) return null;

  return (
    <div ref={ref} className="tnr-lc" data-layout={ringable ? 'ring' : 'grid'}
      data-anim={ready ? 'ready' : undefined} data-inview={inView ? 'true' : undefined}
      style={{ '--n': others.length }}>
      {ringable ? (
        <div className="tnr-lc-stage">
          {/* Orbit guide and connecting lines — decoration only. */}
          <svg className="tnr-lc-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id="tnr-lc-line" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#C89A2B" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#176B49" stopOpacity="0.45" />
              </linearGradient>
            </defs>
            <ellipse className="tnr-lc-orbit" cx="50" cy="50" rx={RX} ry={RY} />
            <ellipse className="tnr-lc-orbit tnr-lc-orbit--inner" cx="50" cy="50" rx={RX * 0.55} ry={RY * 0.55} />
            {seats.map(({ m, x, y }, i) => (
              <line key={m.slug} className="tnr-lc-line" x1="50" y1="50" x2={x} y2={y}
                pathLength="1" style={{ '--i': i }} />
            ))}
          </svg>

          <div className="tnr-lc-center">
            <LeaderCard m={leader} label={leaderLabel} />
          </div>

          {/* In reading order (from the top, clockwise), so a keyboard or a
              screen reader goes round the circle the way the eye does. */}
          <ul className="tnr-lc-ring" aria-label="Committee members">
            {seats.map(({ m, x, y }, i) => (
              <li key={m.slug} className="tnr-lc-seat" data-half={y > 50 ? 'bottom' : 'top'}
                style={{ '--x': `${x}%`, '--y': `${y}%`, '--i': i }}>
                <MemberCard m={m} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          {leader && <div className="tnr-lc-center tnr-lc-center--static"><LeaderCard m={leader} label={leaderLabel} /></div>}
          <ul className="tnr-lc-grid" aria-label="Committee members">
            {(leader ? others : members).map((m, i) => (
              <li key={m.slug} className="tnr-lc-seat tnr-lc-seat--grid" style={{ '--i': i }}><MemberCard m={m} /></li>
            ))}
          </ul>
        </>
      )}

      {/* The phone layout: the same people, the leader on top and the rest
          below in a two-column ring-style grid. Rendered alongside the ring
          and switched by the stylesheet, so the server and the browser draw
          the same markup and nothing jumps when the page wakes up. Only one
          of the two is ever displayed, and `display: none` takes the other
          out of the tab order and the accessibility tree, so nobody meets
          the same person twice. */}
      {ringable && (
        <ul className="tnr-lc-grid tnr-lc-grid--phone" aria-label="Committee members">
          {others.map((m, i) => (
            <li key={m.slug} className="tnr-lc-seat tnr-lc-seat--grid" style={{ '--i': i }}><MemberCard m={m} /></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Portrait({ m, size, priority = false }) {
  const [failed, setFailed] = useState(false);
  const name = clean(m.name) || clean(m.designation);
  return (
    <span className="tnr-lc-photo">
      {m.photo_url && !failed ? (
        <Image src={m.photo_url} alt="" fill sizes={`${size}px`} priority={priority}
          className="object-cover" style={{ objectPosition: m.photo_position || '50% 20%' }}
          onError={() => setFailed(true)} />
      ) : (
        <span className="tnr-lc-mono" aria-hidden="true">{m.monogram || initials(name)}</span>
      )}
    </span>
  );
}

function LeaderCard({ m, label }) {
  const name = clean(m.name) || 'To Be Announced';
  const sub = clean(m.profession) || academicTitle(m.qualification, m.field) || clean(m.affiliation);
  return (
    <a href={executiveHref(m)} className="tnr-lc-leader"
      aria-label={`${name}, ${label}${sub ? `, ${sub}` : ''}. View profile`}>
      <span className="tnr-lc-halo" aria-hidden="true" />
      <Portrait m={m} size={240} />
      <span className="tnr-lc-chip">{label}</span>
      <span className="tnr-lc-leader-name">{name}</span>
      {sub && <span className="tnr-lc-leader-sub">{sub}</span>}
      <span className="tnr-lc-cta">View profile <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" /></span>
    </a>
  );
}

function MemberCard({ m }) {
  const name = clean(m.name) || 'To Be Announced';
  const role = clean(m.designation);
  const detail = academicTitle(m.qualification, m.field) || clean(m.affiliation);
  return (
    <a href={executiveHref(m)} className="tnr-lc-member"
      aria-label={`${name}, ${role}. View profile`}>
      <Portrait m={m} size={130} />
      <span className="tnr-lc-name">{name}</span>
      <span className="tnr-lc-role">{role}</span>
      {/* A small preview on hover or keyboard focus. */}
      {(detail || m.summary) && (
        <span className="tnr-lc-tip" aria-hidden="true">
          {detail && <b>{detail}</b>}
          {m.summary && <span>{clean(m.summary)}</span>}
        </span>
      )}
    </a>
  );
}
