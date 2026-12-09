'use client';
import { useCallback, useEffect, useState } from 'react';
import { aGet, aPatch } from './adminApi';
import { HOME_STAT_FIELDS } from '@/lib/homeStats';

/* Admin → Home Statistics.
 *
 * The six figures under the home-page hero. "Automatic" counts them live from
 * the database; "Manual" shows what is typed here. A manual field left blank
 * keeps the live figure for that tile. */
const C = { deep: '#0A3D2C', green: '#176B49', line: '#E7EAE8', muted: '#5A6660' };
const input = 'w-full rounded-xl border px-3 py-2 text-[14px] outline-none focus:border-[#C89A2B]';

export default function HomeStatsTab({ toast }) {
  const [d, setD] = useState(null);
  const [mode, setMode] = useState('auto');
  const [vals, setVals] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await aGet('/api/admin/home-stats');
    if (!r?.ok) return toast?.(r?.message || 'Could not load home statistics.', 'err');
    setD(r);
    setMode(r.setting.mode);
    setVals(Object.fromEntries(HOME_STAT_FIELDS.map(([k]) => [k, r.setting.values[k] ?? ''])));
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  async function save() {
    setBusy(true);
    const r = await aPatch('/api/admin/home-stats', { mode, values: vals });
    setBusy(false);
    if (!r?.ok) return toast?.(r?.message || 'Could not save.', 'err');
    toast?.(r.message || 'Saved.');
    load();
  }

  if (!d) return <p className="p-4 text-sm" style={{ color: C.muted }}>Loading…</p>;
  const manual = mode === 'manual';

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-[20px] font-black" style={{ color: C.deep }}>Home Statistics</h2>
        <p className="mt-1 text-[13.5px]" style={{ color: C.muted }}>
          The six figures shown under the hero on the home page.
        </p>
      </div>

      <fieldset className="rounded-2xl border bg-white p-4" style={{ borderColor: C.line }}>
        <legend className="px-1 text-[12px] font-bold uppercase tracking-wider" style={{ color: C.muted }}>Source</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[['auto', 'Automatic', 'Counted live from the membership database.'],
            ['manual', 'Manual', 'Show the figures entered below.']].map(([key, title, hint]) => (
            <label key={key}
              className="flex cursor-pointer items-start gap-3 rounded-xl border p-3"
              style={{ borderColor: mode === key ? C.green : C.line, background: mode === key ? 'rgba(23,107,73,.06)' : '#fff' }}>
              <input type="radio" name="home-stats-mode" value={key} checked={mode === key}
                onChange={() => setMode(key)} className="mt-1" />
              <span>
                <span className="block text-[14px] font-bold" style={{ color: C.deep }}>{title}</span>
                <span className="block text-[12.5px]" style={{ color: C.muted }}>{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.line }}>
        <table className="w-full text-[14px]">
          <thead>
            <tr className="text-left text-[12px] uppercase tracking-wider" style={{ color: C.muted, background: '#FAFAF7' }}>
              <th className="px-4 py-2.5 font-bold">Figure</th>
              <th className="px-4 py-2.5 font-bold">Live count</th>
              <th className="px-4 py-2.5 font-bold">Manual figure</th>
            </tr>
          </thead>
          <tbody>
            {HOME_STAT_FIELDS.map(([key, label]) => (
              <tr key={key} className="border-t" style={{ borderColor: C.line }}>
                <td className="px-4 py-2.5 font-semibold" style={{ color: C.deep }}>
                  <label htmlFor={`hs-${key}`}>{label}</label>
                </td>
                <td className="px-4 py-2.5 tabular-nums" style={{ color: C.muted }}>
                  {d.live[key] ?? '—'}
                </td>
                <td className="px-4 py-2">
                  <input id={`hs-${key}`} type="number" min="0" step="1" inputMode="numeric"
                    className={input} style={{ borderColor: C.line, maxWidth: 160 }}
                    disabled={!manual} value={vals[key] ?? ''}
                    placeholder={manual ? 'use live count' : ''}
                    onChange={e => setVals(v => ({ ...v, [key]: e.target.value }))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[12.5px] leading-relaxed" style={{ color: C.muted }}>
        In Manual mode a field left blank shows the live count for that figure. These numbers are public,
        so enter the real figures from your records. Switch back to Automatic once the member data is complete.
      </p>

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={busy}
          className="rounded-lg px-4 py-2 text-[13.5px] font-bold text-white disabled:opacity-50"
          style={{ background: C.green }}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        {d.updated_at && (
          <span className="text-[12px]" style={{ color: C.muted }}>
            Last saved {new Date(d.updated_at).toLocaleString()}{d.updated_by ? ` by ${d.updated_by}` : ''}
          </span>
        )}
      </div>
    </div>
  );
}
