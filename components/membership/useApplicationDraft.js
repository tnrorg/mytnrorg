'use client';
import { useEffect, useRef, useState } from 'react';

const KEY = 'tnr_application_draft_v1';
// Never written to storage.
//
//   photo_data       — large base64; would blow the storage budget, and leaves
//                      a face behind on a shared or internet-café machine.
//   password         — never persist a plaintext password anywhere, least of
//                      all in storage that any XSS could read.
const OMIT = [
  'photo_data',
  'password', 'password_confirm',
];

/* WHERE THE DRAFT LIVES: sessionStorage, not localStorage.
 *
 * The application is public — there is no account yet — so a draft cannot be
 * tied to a person. In localStorage it outlived the visit: the next person on
 * a shared phone, a family laptop or an internet-café PC opened the form and
 * found a stranger's name, mobile number, email, date of birth and village
 * already filled in. sessionStorage belongs to the one browser tab: it
 * survives a refresh, a dropped connection and moving between steps (the
 * cases the draft exists for), and is gone when the tab closes.
 *
 * A draft saved by the previous version in localStorage is carried over once
 * on the first visit and then DELETED from localStorage, so nobody mid-way
 * through an application loses their answers to this change. */
function store() {
  try { return window.sessionStorage; } catch { return null; }
}

/** Auto-saves the in-progress application so a refresh or a dropped
 *  connection does not lose a long-form answer. Returns a save indicator. */
export function useApplicationDraft(form, setForm, blank) {
  const [status, setStatus] = useState('idle');   // idle | saved | restored
  const restored = useRef(false);
  const timer = useRef(null);
  /* Set by clearDraft. A save scheduled just before the application was sent
     would otherwise fire AFTER it was cleared and write the applicant's
     details straight back. The next pending save is cancelled, and the one
     change that follows a reset is not saved. */
  const suppress = useRef(false);

  // Restore once, on mount.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      let raw = store()?.getItem(KEY);
      // One-time carry-over from the old, persistent location.
      try {
        const legacy = window.localStorage.getItem(KEY);
        if (legacy) {
          if (!raw) raw = legacy;
          window.localStorage.removeItem(KEY);
        }
      } catch { /* localStorage blocked — nothing to migrate */ }
      if (!raw) return;
      const saved = JSON.parse(raw);
      // Only merge keys the current form actually knows about, so an older
      // draft cannot inject stale or unexpected fields.
      const clean = Object.fromEntries(
        Object.entries(saved).filter(([k]) => k in blank && !OMIT.includes(k)));
      if (Object.keys(clean).length) {
        setForm(f => ({ ...f, ...clean }));
        setStatus('restored');
      }
    } catch { /* corrupted draft — ignore and start fresh */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced save on change.
  useEffect(() => {
    if (!restored.current) return;
    if (suppress.current) { suppress.current = false; return; }
    const t = timer.current = setTimeout(() => {
      try {
        const body = Object.fromEntries(
          Object.entries(form).filter(([k]) => !OMIT.includes(k)));
        store()?.setItem(KEY, JSON.stringify(body));
        setStatus(s => (s === 'restored' ? s : 'saved'));
      } catch { /* storage full or blocked — saving is best-effort */ }
    }, 600);
    return () => clearTimeout(t);
  }, [form]);

  const clearDraft = () => {
    clearTimeout(timer.current);
    suppress.current = true;
    try { store()?.removeItem(KEY); } catch {}
    try { window.localStorage.removeItem(KEY); } catch {}
  };
  return { status, clearDraft };
}
