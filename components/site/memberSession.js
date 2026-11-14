'use client';
import { useEffect, useState } from 'react';

/* ── Who is signed in, for the public site ────────────────────────────────────
 *
 * ONE place that answers "is a member signed in, and who". The header's
 * account menu, the mobile Account sheet and the notification bell all need
 * the answer on the same page load; each asking the server separately would be
 * three identical requests to /api/member/me. The first caller starts the
 * request and every other caller waits on the same promise.
 *
 * The token is CHECKED, not trusted. Its mere presence in localStorage says
 * nothing — it may be expired, revoked, or belong to a suspended account — so
 * the server is asked, and a token it rejects is removed so the next page load
 * does not ask again.
 *
 * Three states, on purpose:
 *   undefined  not known yet (server render, or the request is in flight)
 *   null       signed out
 *   {…}        the member, exactly as /api/member/me returns it
 * Rendering "signed out" while the answer is unknown would flash LOGIN at
 * every signed-in member on every page.
 *
 * This is display state only. Every member page and API checks the session on
 * the server; nothing here grants access to anything.
 */

const MEMBER_KEY = 'tnr_member_token';
const ADMIN_KEY = 'tnr_admin_token';

/* Each answer is kept together with the token it was asked about. If the
   token has changed since — the member signed in or out on another page of
   the site without a full reload — the cached answer belongs to someone else
   and is asked again. */
let memberPromise = null, memberFor;
let adminPromise = null, adminFor;

const readToken = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }   // storage blocked
};

export function loadMemberSession() {
  const token = readToken(MEMBER_KEY);
  if (memberPromise && memberFor === token) return memberPromise;
  memberFor = token;
  memberPromise = (async () => {
    if (!token) return null;
    try {
      const r = await fetch('/api/member/me', {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
      });
      const j = await r.json();
      if (j?.ok && j.member) return j.member;
      // Expired, revoked, or suspended: forget it.
      try { localStorage.removeItem(MEMBER_KEY); } catch { /* ignore */ }
      memberFor = null;          // the removed token's answer is the no-token answer
      return null;
    } catch {
      return null;           // offline: treat as signed out, keep the token
    }
  })();
  return memberPromise;
}

/* An administrator's session, if this browser holds one. Only the admin panel
   link depends on it. Nothing is asked of the server unless an admin token is
   actually present, so ordinary visitors never make this request. The token
   is not removed on failure — the admin panel owns its own session. */
export function loadAdminSession() {
  const token = readToken(ADMIN_KEY);
  if (adminPromise && adminFor === token) return adminPromise;
  adminFor = token;
  adminPromise = (async () => {
    if (!token) return null;
    try {
      const r = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
      });
      if (!r.ok) return null;
      const j = await r.json();
      return j?.ok ? { username: j.username || null } : null;
    } catch {
      return null;
    }
  })();
  return adminPromise;
}

function useLoaded(load) {
  const [value, setValue] = useState(undefined);
  useEffect(() => {
    let live = true;
    load().then(v => { if (live) setValue(v); });
    return () => { live = false; };
  }, [load]);
  return value;
}

/** The signed-in member: undefined while unknown, null when signed out. */
export const useMemberSession = () => useLoaded(loadMemberSession);

/** `{ username }` when this browser holds a valid admin session, else null. */
export const useAdminSession = () => useLoaded(loadAdminSession);

/* Sign the member out, the way the site always has: the session is the token
   in this browser, so removing it ends the session here. Then a full reload,
   not a router push — every component holding member state (like buttons,
   the bell, this module's cache) has to forget who this was.

   Signing out of EVERY device is a separate, server-side action in the
   member portal (Account Settings), and is untouched by this. */
export function signOutMember(to = '/') {
  try { localStorage.removeItem(MEMBER_KEY); } catch { /* ignore */ }
  memberPromise = null;
  window.location.href = to;
}
