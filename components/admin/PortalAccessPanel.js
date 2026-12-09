'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { aGet, aPost } from './adminApi';

/* Members → "Portal access" panel (Super Admin only).
 *
 * Shows how many members have no password and sends each of them a one-time
 * "set a new password" email, a few at a time, with progress. Each member is
 * emailed once by this button; see the bulk-invite route for the rules. */
export default function PortalAccessPanel({ toast }) {
  const [c, setC] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [running, setRunning] = useState(false);
  const [sent, setSent] = useState(0);
  const [note, setNote] = useState('');
  const stop = useRef(false);

  const load = useCallback(async () => {
    const r = await aGet('/api/admin/membership/members/bulk-invite');
    if (!r?.ok) { setHidden(true); return; }      // not a Super Admin, or not deployed yet
    setC(r.counts);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run() {
    if (!c?.not_yet_emailed) return;
    if (!window.confirm(`Send a "set a new password" email to ${c.not_yet_emailed} member(s)?\n\nEach member is emailed once. This cannot be undone.`)) return;
    stop.current = false; setRunning(true); setSent(0); setNote('');
    let total = 0;
    for (;;) {
      if (stop.current) { setNote('Stopped. Press Send again to continue with the rest.'); break; }
      const r = await aPost('/api/admin/membership/members/bulk-invite', { confirm: 'SEND' });
      if (!r?.ok) { setNote(r?.message || 'Sending failed. Nothing more was sent.'); break; }
      total += r.sent; setSent(total); setC(r.counts);
      if (r.failed?.length) setNote(`Could not send to: ${r.failed.map(f => f.membership_id).join(', ')}. ${r.message || 'They will be retried next time.'}`);
      if (r.capped) { setNote(r.message); break; }
      if (r.stopped || r.done || (r.sent === 0 && !r.failed?.length)) break;
    }
    setRunning(false);
    toast?.(`${total} email(s) sent.`, 'ok');
    load();
  }

  if (hidden || !c) return null;
  if (!c.not_yet_emailed && !c.emailed_no_password_yet && !running) return null;

  return (
    <div className="rounded-xl border border-tnr-gold/30 bg-white/5 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-[220px] flex-1">
          <h3 className="text-[15px] font-bold text-tnr-cream">Portal access</h3>
          <p className="mt-1 text-[13px] text-tnr-cream/60">
            Members without a password cannot sign in. Send them a one-time link to set a new one.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-[13px] sm:grid-cols-4">
            {[['Members', c.members], ['Have a password', c.with_password],
              ['Not emailed yet', c.not_yet_emailed], ['Emailed, no password yet', c.emailed_no_password_yet]].map(([k, v]) => (
              <div key={k}>
                <dt className="text-tnr-cream/50">{k}</dt>
                <dd className="text-[17px] font-bold tabular-nums text-tnr-cream">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex items-center gap-2">
          {running
            ? <button type="button" className="btn-ghost !py-2 text-sm" onClick={() => { stop.current = true; }}>Stop</button>
            : <button type="button" className="btn-ghost !py-2 text-sm" disabled={!c.not_yet_emailed} onClick={run}>
                Send password emails{c.not_yet_emailed ? ` (${c.not_yet_emailed})` : ''}
              </button>}
        </div>
      </div>
      {(running || sent > 0) && (
        <p className="mt-3 text-[13px] text-tnr-cream/70" role="status" aria-live="polite">
          {running ? 'Sending… ' : ''}{sent} sent{c.not_yet_emailed ? `, ${c.not_yet_emailed} to go` : ''}.
        </p>
      )}
      {note && <p className="mt-2 text-[13px] text-amber-300">{note}</p>}
      <p className="mt-2 text-[12px] text-tnr-cream/40">
        Sent in the last 24 hours: {c.sent_last_24h} of {c.daily_cap} allowed per day.
      </p>
    </div>
  );
}
