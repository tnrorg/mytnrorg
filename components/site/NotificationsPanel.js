'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell, Newspaper, Megaphone, CalendarDays, PenLine, GraduationCap, Briefcase,
  Trophy, MessageSquare, Users, LogIn, UserPlus, CheckCheck,
} from 'lucide-react';
import { useMemberSession } from './memberSession';
import { useUnreadCount, setUnread } from './notificationStore';
import { ACCOUNT_ROUTES } from './navConfig';

/* ── The notifications panel (inside the bottom sheet) ───────────────────────
 *
 * Signed-in member: their own notifications, from the existing endpoint —
 *   All / Unread, newest first, twenty at a time with "Show older", each one
 *   marked read when opened, and "Mark all as read".
 *
 * Visitor: what TNR has published lately (public items only), with a way to
 *   sign in. No badge, no personal list, nothing stored.
 *
 * Every row links to the content's own page. A member's link may go to the
 * fuller page in their portal (an opportunity's details); a visitor's always
 * goes to the public one.
 */

const ICONS = {
  news: Newspaper, announcement: Megaphone, event: CalendarDays, opinion: PenLine,
  scholarship: GraduationCap, opportunity: Briefcase, success_story: Trophy,
  update: Users, comment: MessageSquare, reply: MessageSquare,
};

export function timeAgo(iso, now = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24); if (d < 7) return `${d} d ago`;
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const token = () => { try { return localStorage.getItem('tnr_member_token'); } catch { return null; } };
const authed = (url, opt = {}) => fetch(url, {
  ...opt, cache: 'no-store',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}`, ...(opt.headers || {}) },
}).then(r => (r.ok ? r.json() : null)).catch(() => null);

export default function NotificationsPanel({ open, onNavigate }) {
  const me = useMemberSession();
  if (me === undefined) return <p className="tnr-np-msg" role="status">Loading…</p>;
  return me ? <MemberList open={open} onNavigate={onNavigate} /> : <PublicList open={open} onNavigate={onNavigate} />;
}

/* ── Member ── */
function MemberList({ open, onNavigate }) {
  const unread = useUnreadCount() || 0;
  const [filter, setFilter] = useState('all');
  const [rows, setRows] = useState(null);        // null = loading
  const [next, setNext] = useState(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const seenUnread = useRef(unread);

  const load = useCallback(async (append = false, cursor = null) => {
    setBusy(true); setError(false);
    const qs = new URLSearchParams({ limit: '20' });
    if (filter === 'unread') qs.set('filter', 'unread');
    if (append && cursor) qs.set('before', cursor);
    const j = await authed(`/api/member/notifications?${qs}`);
    setBusy(false);
    if (!j?.ok) { setError(true); if (!append) setRows([]); return; }
    setRows(prev => (append ? [...(prev || []), ...j.notifications] : j.notifications));
    setMore(!!j.has_more); setNext(j.next_before || null);
    setUnread(j.unread);
  }, [filter]);

  // Load when the panel opens or the filter changes.
  useEffect(() => { if (open) load(false); }, [open, load]);

  // Something new arrived while the panel is open: show it.
  useEffect(() => {
    if (open && unread > seenUnread.current) load(false);
    seenUnread.current = unread;
  }, [unread, open, load]);

  const markOne = (n) => {
    if (n.read_at) return;
    setRows(rs => rs?.map(r => (r.id === n.id ? { ...r, read_at: new Date().toISOString() } : r)));
    setUnread(Math.max(0, unread - 1));
    // keepalive: the request survives the page navigating away to the content.
    fetch('/api/member/notifications', {
      method: 'PATCH', keepalive: true, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ id: n.id }),
    }).catch(() => {});
  };

  const markAll = async () => {
    setRows(rs => rs?.map(r => (r.read_at ? r : { ...r, read_at: new Date().toISOString() })));
    setUnread(0);
    const j = await authed('/api/member/notifications', { method: 'PATCH', body: '{}' });
    if (j?.ok) { setUnread(j.unread); if (filter === 'unread') setRows([]); }
  };

  return (
    <>
      <div className="tnr-np-bar">
        <div className="tnr-np-tabs" role="tablist" aria-label="Show">
          {[['all', 'All'], ['unread', unread ? `Unread (${unread > 99 ? '99+' : unread})` : 'Unread']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k}
              className="tnr-np-tab" data-on={filter === k ? 'true' : 'false'} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {unread > 0 && (
          <button type="button" className="tnr-np-markall" onClick={markAll}>
            <CheckCheck size={15} strokeWidth={2.4} aria-hidden="true" /> Mark all as read
          </button>
        )}
      </div>

      {rows === null && <Skeleton />}
      {rows && !rows.length && !busy && (
        <div className="tnr-np-empty" role="status">
          <span className="tnr-np-empty-ico"><Bell size={22} aria-hidden="true" /></span>
          <strong>{error ? 'Could not load your notifications' : filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}</strong>
          <span>{error ? 'Check your connection and try again.' : 'New news, opinions, opportunities and stories will appear here.'}</span>
        </div>
      )}
      {!!rows?.length && (
        <ul className="tnr-np-list">
          {rows.map(n => <Row key={n.id} n={n} unreadRow={!n.read_at}
            onOpen={() => { markOne(n); onNavigate(); }} />)}
        </ul>
      )}
      {more && (
        <button type="button" className="tnr-np-more" disabled={busy} onClick={() => load(true, next)}>
          {busy ? 'Loading…' : 'Show older notifications'}
        </button>
      )}
      <a href={ACCOUNT_ROUTES.notifications} className="tnr-np-all" onClick={onNavigate}>Open in My Portal</a>
    </>
  );
}

/* ── Visitor ── */
function PublicList({ open, onNavigate }) {
  const [rows, setRows] = useState(null);
  const [next, setNext] = useState(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (cursor = null) => {
    setBusy(true);
    const qs = new URLSearchParams({ limit: '15' });
    if (cursor) qs.set('before', cursor);
    const j = await fetch(`/api/public/updates?${qs}`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null)).catch(() => null);
    setBusy(false);
    const list = (j?.updates || []).map(u => ({ ...u, read_at: 'n/a' }));
    setRows(prev => (cursor ? [...(prev || []), ...list] : list));
    setMore(!!j?.has_more); setNext(j?.next_before || null);
  }, []);

  useEffect(() => { if (open && rows === null) load(); }, [open, rows, load]);

  return (
    <>
      <div className="tnr-np-guest">
        <p>Sign in to get notifications for new news, opinions, scholarships and stories.</p>
        <div className="tnr-np-guest-actions">
          <a href={ACCOUNT_ROUTES.login} onClick={onNavigate} className="tnr-np-btn">
            <LogIn size={15} strokeWidth={2.4} aria-hidden="true" /> Login
          </a>
          <a href={ACCOUNT_ROUTES.register} onClick={onNavigate} className="tnr-np-btn tnr-np-btn--primary">
            <UserPlus size={15} strokeWidth={2.4} aria-hidden="true" /> Register
          </a>
        </div>
      </div>
      <h3 className="tnr-np-sub">Latest from TNR</h3>
      {rows === null && <Skeleton />}
      {rows && !rows.length && (
        <div className="tnr-np-empty" role="status">
          <span className="tnr-np-empty-ico"><Bell size={22} aria-hidden="true" /></span>
          <strong>Nothing new yet</strong>
          <span>New TNR news and announcements will appear here.</span>
        </div>
      )}
      {!!rows?.length && (
        <ul className="tnr-np-list">
          {rows.map(n => <Row key={n.id} n={n} unreadRow={false} onOpen={onNavigate} />)}
        </ul>
      )}
      {more && (
        <button type="button" className="tnr-np-more" disabled={busy} onClick={() => load(next)}>
          {busy ? 'Loading…' : 'Show older'}
        </button>
      )}
    </>
  );
}

function Row({ n, unreadRow, onOpen }) {
  const Icon = ICONS[n.category] || Bell;
  const inner = (
    <>
      <span className="tnr-np-ico" data-cat={n.category || 'general'}><Icon size={18} strokeWidth={2.1} aria-hidden="true" /></span>
      <span className="tnr-np-txt">
        <span className="tnr-np-title">{n.title}</span>
        {n.body && <span className="tnr-np-body">{n.body}</span>}
        <span className="tnr-np-time">{timeAgo(n.created_at)}</span>
      </span>
      {unreadRow && <span className="tnr-np-dot" aria-hidden="true" />}
      {unreadRow && <span className="sr-only"> (unread)</span>}
    </>
  );
  const external = /^https?:\/\//i.test(n.link || '');
  return (
    <li>
      {n.link ? (
        <a href={n.link} className="tnr-np-row" data-unread={unreadRow ? 'true' : 'false'} onClick={onOpen}
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{inner}</a>
      ) : (
        <button type="button" className="tnr-np-row" data-unread={unreadRow ? 'true' : 'false'} onClick={onOpen}>{inner}</button>
      )}
    </li>
  );
}

function Skeleton() {
  return (
    <ul className="tnr-np-list" aria-busy="true" aria-label="Loading">
      {[0, 1, 2].map(i => (
        <li key={i} className="tnr-np-row tnr-np-skel"><span className="tnr-np-ico" /><span className="tnr-np-txt"><i /><i /></span></li>
      ))}
    </ul>
  );
}
