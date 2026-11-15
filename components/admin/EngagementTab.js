'use client';
import { useCallback, useEffect, useState } from 'react';
import { aGet, aPatch } from './adminApi';
import { Card } from './ui';

/* Comments & Reports — moderation for comments in the feed.
 *
 *   Reports          comments members have reported, most-reported first, with
 *                    every reason and note. Hide (with a reason, kept on record)
 *                    or Dismiss (the comment is fine).
 *   Recent comments  the newest comments on news, stories and opportunities,
 *                    for a moderator who wants to look without waiting for a
 *                    report. Opinion comments keep their own list under Opinions.
 *
 * Which comments an admin sees and can act on depends on their areas: opinion
 * comments need Opinions, the rest need Website Content. The server enforces
 * this for every action; this screen only shows what it is sent.
 */
const fmt = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const REASON = { spam: 'Spam', abuse: 'Abusive', harassment: 'Harassment', misinformation: 'False information', privacy: 'Private information', other: 'Other' };

export default function EngagementTab({ toast }) {
  const [view, setView] = useState('reports');
  const [rows, setRows] = useState(null);
  const [setup, setSetup] = useState(true);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setRows(null);
    const r = await aGet(`/api/admin/engagement?view=${view}`);
    if (!r?.ok) { setRows([]); toast?.(r?.message || 'Could not load.', 'error'); return; }
    setSetup(r.setup !== false);
    setRows(view === 'reports' ? r.items || [] : r.comments || []);
  }, [view, toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (row, action) => {
    let reason = '';
    if (action === 'hide') {
      reason = window.prompt('Why is this comment being hidden? (kept with the record)') || '';
      if (!reason.trim()) return;
    }
    setBusy(`${row.source}:${row.comment_id || row.id}`);
    const r = await aPatch('/api/admin/engagement', { source: row.source, comment_id: row.comment_id || row.id, action, reason });
    setBusy('');
    if (r?.ok) { toast?.(action === 'hide' ? 'Comment hidden.' : action === 'restore' ? 'Comment restored.' : 'Reports dismissed.'); load(); }
    else toast?.(r?.message || 'Could not do that.', 'error');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[['reports', 'Reports'], ['recent', 'Recent comments']].map(([k, l]) => (
          <button key={k} onClick={() => setView(k)}
            className={`px-3 py-1.5 rounded-full text-[12px] font-bold border ${view === k
              ? 'bg-tnr-gold/20 text-tnr-gold border-tnr-gold/40' : 'text-tnr-cream/70 border-white/10 hover:bg-white/5'}`}>{l}</button>
        ))}
        <button onClick={load} className="ml-auto text-[12px] text-tnr-cream/60 hover:text-tnr-cream">Refresh</button>
      </div>

      {!setup && (
        <Card><p className="text-sm text-amber-300">Feed comments are not set up yet. Run <code>supabase/migration_feed_engagement.sql</code> in Supabase.</p></Card>
      )}
      {rows === null && <Card><p className="text-sm text-tnr-cream/50">Loading…</p></Card>}
      {rows && !rows.length && setup && (
        <Card><p className="text-sm text-tnr-cream/40 text-center py-8">
          {view === 'reports' ? 'No open reports. Nothing needs a decision.' : 'No comments yet.'}
        </p></Card>
      )}

      {rows?.map(row => {
        const id = row.comment_id || row.id;
        const hidden = view === 'reports' ? row.hidden : (row.status !== 'approved' || !!row.deleted_at);
        const k = `${row.source}:${id}`;
        return (
          <Card key={k} className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-tnr-cream/60">
              <span className="font-bold text-tnr-cream">{row.author?.full_name || 'Member'}</span>
              {row.author?.membership_id && <span>{row.author.membership_id}</span>}
              <span>· {fmt(row.created_at)}</span>
              {row.on && <a href={row.on.link} target="_blank" rel="noreferrer" className="underline">on {row.on.type}: {row.on.title}</a>}
              {hidden && <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30 font-bold">
                {row.deleted_by === 'self' ? 'Deleted by writer' : 'Hidden'}</span>}
              {row.moderated_by && <span>· by {row.moderated_by}{row.moderation_reason ? ` — ${row.moderation_reason}` : ''}</span>}
            </div>
            <p className="text-sm text-tnr-cream whitespace-pre-line break-words">{row.body}</p>
            {view === 'reports' && (
              <ul className="text-[12px] text-tnr-cream/70 space-y-0.5">
                {row.reports.map((r, i) => (
                  <li key={i}>⚑ <b>{REASON[r.reason] || r.reason}</b> — {r.by}, {fmt(r.at)}{r.note ? `: “${r.note}”` : ''}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {!hidden && (
                <button disabled={busy === k} onClick={() => act(row, 'hide')}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-bold bg-red-500/15 text-red-300 border border-red-500/30">Hide comment</button>
              )}
              {hidden && row.deleted_by !== 'self' && (
                <button disabled={busy === k} onClick={() => act(row, 'restore')}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-bold bg-green-500/15 text-green-300 border border-green-500/30">Restore</button>
              )}
              {view === 'reports' && (
                <button disabled={busy === k} onClick={() => act(row, 'dismiss')}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-bold text-tnr-cream/80 border border-white/15">Dismiss reports</button>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
