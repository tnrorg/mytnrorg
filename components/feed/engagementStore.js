'use client';
import { useEffect, useSyncExternalStore } from 'react';

/* ── Likes, comments and shares for every card on the feed ───────────────────
 *
 * ONE REQUEST FOR THE WHOLE SCREEN. Each card registers its key
 * ("news:<id>", "opinion:<id>" …); registrations arriving together are sent
 * as one batch to /api/public/engagement, which answers with one database
 * call. Twenty cards cost one request, not twenty.
 *
 * STAYING CURRENT without heavy machinery. Live database subscriptions are not
 * available to TNR members (they sign in with the site's own token, not
 * Supabase Auth — see components/site/notificationStore.js), so:
 *   • your own actions update the card at once (optimistically, rolled back
 *     if the server refuses);
 *   • every other open tab of the site gets the same change immediately,
 *     through BroadcastChannel;
 *   • other people's likes and comments arrive when the tab comes back into
 *     view, and every 60 seconds while it is visible — one batched request,
 *     never in a background tab.
 */

const POLL_MS = 60_000;
const CHANNEL = 'tnr-engagement';

const counts = new Map();          // key → { likes, comments, shares }
const liked = new Set();           // keys the signed-in member has liked
const registered = new Map();      // key → number of cards showing it
const listeners = new Set();
let version = 0;
let pending = new Set();
let batchTimer = 0;
let pollTimer = 0;
let channel = null;
let started = false;

const emit = () => { version += 1; listeners.forEach(l => l()); };
const token = () => { try { return localStorage.getItem('tnr_member_token'); } catch { return null; } };

/* The random key a visitor's browser keeps, so their likes can be recognised
   as theirs (the same key opinion likes already use). Created on first need,
   never sent anywhere but TNR, and only ever stored by the server as a hash. */
export function browserKey() {
  try {
    let k = localStorage.getItem('tnr_like_key');
    if (!k) { k = crypto.randomUUID(); localStorage.setItem('tnr_like_key', k); }
    return k;
  } catch { return ''; }
}

async function fetchKeys(keys) {
  if (!keys.length) return;
  const t = token();
  for (let i = 0; i < keys.length; i += 60) {
    const chunk = keys.slice(i, i + 60);
    try {
      const r = await fetch(`/api/public/engagement?items=${encodeURIComponent(chunk.join(','))}`, {
        cache: 'no-store',
        headers: t ? { Authorization: `Bearer ${t}` } : { 'X-TNR-Like-Key': browserKey() },
      });
      const j = r.ok ? await r.json() : null;
      if (!j?.ok) continue;
      for (const k of chunk) {
        if (j.counts?.[k]) counts.set(k, j.counts[k]);
        else if (!counts.has(k)) counts.set(k, { likes: 0, comments: 0, shares: 0 });
        if ((j.liked || []).includes(k)) liked.add(k); else liked.delete(k);
      }
    } catch { /* keep what we had */ }
  }
  emit();
}

function flush() {
  batchTimer = 0;
  const keys = [...pending];
  pending = new Set();
  fetchKeys(keys);
}

const refreshAll = () => fetchKeys([...registered.keys()]);

function schedulePoll() {
  clearTimeout(pollTimer);
  if (!registered.size || document.visibilityState !== 'visible') return;
  pollTimer = setTimeout(() => { refreshAll().finally(schedulePoll); }, POLL_MS);
}
const onVisible = () => {
  if (document.visibilityState === 'visible') { refreshAll(); schedulePoll(); } else clearTimeout(pollTimer);
};

function start() {
  if (started) return;
  started = true;
  document.addEventListener('visibilitychange', onVisible);
  try {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (e) => {
      const d = e?.data;
      if (!d?.key) return;
      if (d.counts) counts.set(d.key, d.counts);
      if (typeof d.liked === 'boolean') { if (d.liked) liked.add(d.key); else liked.delete(d.key); }
      emit();
    };
  } catch { channel = null; }
  schedulePoll();
}

function stopIfIdle() {
  if (registered.size) return;
  started = false;
  clearTimeout(pollTimer);
  document.removeEventListener('visibilitychange', onVisible);
  try { channel?.close(); } catch { /* ignore */ }
  channel = null;
}

export function register(key) {
  registered.set(key, (registered.get(key) || 0) + 1);
  start();
  if (!counts.has(key)) {
    pending.add(key);
    if (!batchTimer) batchTimer = setTimeout(flush, 30);
  }
  return () => {
    const n = (registered.get(key) || 1) - 1;
    if (n) registered.set(key, n); else registered.delete(key);
    stopIfIdle();
  };
}

/** Change a card's state here, and tell the site's other open tabs. */
export function update(key, { counts: c, liked: l } = {}) {
  if (c) counts.set(key, { ...(counts.get(key) || { likes: 0, comments: 0, shares: 0 }), ...c });
  if (typeof l === 'boolean') { if (l) liked.add(key); else liked.delete(key); }
  emit();
  try { channel?.postMessage({ key, counts: counts.get(key), liked: typeof l === 'boolean' ? l : undefined }); } catch { /* closed */ }
}

export const read = (key) => ({ counts: counts.get(key) || null, liked: liked.has(key) });

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

/** { counts: {likes, comments, shares} | null (loading), liked: boolean } */
export function useEngagement(key) {
  useEffect(() => (key ? register(key) : undefined), [key]);
  useSyncExternalStore(subscribe, () => version, () => 0);
  return key ? read(key) : { counts: null, liked: false };
}

/* For tests: a clean slate. */
export function __reset() {
  counts.clear(); liked.clear(); registered.clear(); pending = new Set();
  clearTimeout(batchTimer); batchTimer = 0; clearTimeout(pollTimer); started = false;
  try { channel?.close(); } catch { /* ignore */ }
  channel = null;
}
