'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { useMemberSession } from './memberSession';

/* ── The unread count, shared by every bell on the page ──────────────────────
 *
 * The bottom bar's Notifications tab and the header bell show the SAME number
 * because they read it from here, not from two requests that could disagree.
 * Marking something read anywhere updates it everywhere — including in other
 * open tabs of the site, via BroadcastChannel.
 *
 * HOW IT STAYS CURRENT
 *
 * Supabase Realtime is not usable here, and that is deliberate: TNR members
 * sign in with the site's own token rather than Supabase Auth, so the
 * database cannot tell one member's browser from another's. Opening a realtime
 * channel on membership_notifications would mean either granting the public
 * key read access to every member's notifications, or a channel that never
 * fires. Neither is acceptable.
 *
 * Instead the count is refreshed:
 *   • when the page opens, and when the tab comes back into view;
 *   • every 60 seconds while the tab is visible — never in a background tab;
 *   • when the connection comes back after being offline;
 *   • at once after this browser marks anything read.
 * The request is a single indexed count (count=1), not the list. After a
 * failure it backs off, up to five minutes, so a server problem is not met
 * with a steady stream of retries.
 *
 * Counting only — the list itself is fetched by the panel when it opens.
 * Nothing here runs for a visitor who is not signed in.
 */

const POLL_MS = 60_000;
const MAX_BACKOFF = 5 * 60_000;
const CHANNEL = 'tnr-notifications';

let unread = null;                   // null = not known (signed out / not loaded)
const listeners = new Set();
let users = 0;
let timer = 0;
let failures = 0;
let inflight = null;
let channel = null;

const emit = () => listeners.forEach(l => l());
const setLocal = (n) => {
  const v = n == null ? null : Math.max(0, Number(n) || 0);
  if (v === unread) return;
  unread = v;
  emit();
};

/** Set the count after an action in this tab, and tell the other tabs. */
export function setUnread(n) {
  setLocal(n);
  try { channel?.postMessage({ unread }); } catch { /* channel closed */ }
}

const token = () => { try { return localStorage.getItem('tnr_member_token'); } catch { return null; } };

export function refreshUnread() {
  if (inflight) return inflight;
  const t = token();
  if (!t) { setLocal(null); return Promise.resolve(null); }
  inflight = fetch('/api/member/notifications?count=1', {
    headers: { Authorization: `Bearer ${t}` }, cache: 'no-store',
  })
    .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
    .then(j => { failures = 0; if (j?.ok) setUnread(j.unread); return unread; })
    .catch(() => { failures += 1; return unread; })
    .finally(() => { inflight = null; schedule(); });
  return inflight;
}

function schedule() {
  clearTimeout(timer);
  if (!users || document.visibilityState !== 'visible') return;
  const wait = failures ? Math.min(MAX_BACKOFF, POLL_MS * 2 ** failures) : POLL_MS;
  timer = setTimeout(refreshUnread, wait);
}

const onVisible = () => { if (document.visibilityState === 'visible') refreshUnread(); else clearTimeout(timer); };
const onRead = () => refreshUnread();

function start() {
  users += 1;
  if (users > 1) return;
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onVisible);
  // The portal's own Notifications page fires this after marking things read.
  window.addEventListener('tnr-notifications-read', onRead);
  try {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (e) => { if (e?.data && 'unread' in e.data) setLocal(e.data.unread); };
  } catch { channel = null; }   // older browser: each tab keeps its own count
  refreshUnread();
}

function stop() {
  users = Math.max(0, users - 1);
  if (users) return;
  clearTimeout(timer);
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('online', onVisible);
  window.removeEventListener('tnr-notifications-read', onRead);
  try { channel?.close(); } catch { /* ignore */ }
  channel = null;
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const snapshot = () => unread;
const serverSnapshot = () => null;

/**
 * The signed-in member's unread count: a number, or null for a visitor (and
 * while it is not yet known). Starts the shared refresh on first use and
 * stops it when the last bell unmounts.
 */
export function useUnreadCount() {
  const me = useMemberSession();
  useEffect(() => {
    if (!me) { setLocal(null); return undefined; }
    start();
    return stop;
  }, [me]);
  const n = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return me ? n : null;
}

/** For the badge: "", "3", or "99+". */
export const badgeText = (n) => (!n ? '' : n > 99 ? '99+' : String(n));
