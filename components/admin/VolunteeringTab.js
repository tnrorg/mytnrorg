'use client';
import { useCallback, useEffect, useState } from 'react';
import { aGet, aPost, aDel } from './adminApi';
import { ROLE_STATUSES, APPLICATION_STATUSES, STATUS_LABEL, LIMITS } from '@/lib/volunteer';
import { CONTRIBUTION_AREAS } from '@/lib/membership/options';

/* Admin → Volunteering.
 *
 * Volunteer roles: published ones appear on the public "Volunteer With TNR"
 * page and in the Member Portal, where members apply. Below each role, the
 * members who applied, with a decision for each. */
const C = { deep: '#0A3D2C', green: '#176B49', line: '#E7EAE8', muted: '#5A6660' };
const input = 'w-full rounded-xl border px-3 py-2 text-[14px] outline-none focus:border-[#C89A2B]';
const btn = 'rounded-lg px-3.5 py-2 text-[13px] font-bold disabled:opacity-50';
const BLANK = { title: '', area: '', description: '', requirements: '', status: 'draft' };
const STATUS_TONE = { draft: '#6B7280', published: '#176B49', closed: '#9A3412' };

export default function VolunteeringTab({ toast }) {
  const [d, setD] = useState(null);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await aGet('/api/admin/volunteer');
    if (!r?.ok) return toast?.(r?.message || 'Could not load volunteering.', 'err');
    setD(r);
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  async function save() {
    setBusy(true);
    const r = await aPost('/api/admin/volunteer', edit);
    setBusy(false);
    if (!r?.ok) return toast?.(r?.message || r?.hint || 'Could not save.', 'err');
    toast?.(r.message || 'Saved.'); setEdit(null); load();
  }
  async function decide(a, status) {
    const r = await aPost('/api/admin/volunteer', { action: 'application', id: a.id, status });
    if (!r?.ok) return toast?.(r?.message || 'Could not update.', 'err');
    toast?.('Updated.'); load();
  }
  async function remove(role) {
    if (!window.confirm(`Delete "${role.title}"? Its applications are deleted with it. Close the role instead to keep the record.`)) return;
    const r = await aDel(`/api/admin/volunteer?id=${role.id}`);
    if (!r?.ok) return toast?.(r?.message || 'Could not delete.', 'err');
    toast?.('Deleted.'); load();
  }

  if (!d) return <p className="p-4 text-sm" style={{ color: C.muted }}>Loading…</p>;
  const appsFor = (id) => d.applications.filter(a => a.volunteer_opportunity_id === id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-black" style={{ color: C.deep }}>Volunteering</h2>
          <p className="mt-1 text-[13.5px]" style={{ color: C.muted }}>
            Published roles appear on the public Volunteer With TNR page and in the Member Portal, where members apply.
          </p>
          {d.hint && <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{d.hint}</p>}
        </div>
        {!edit && <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} onClick={() => setEdit({ ...BLANK })}>+ New volunteer role</button>}
      </div>

      {edit && (
        <section className="rounded-2xl border bg-white p-5" style={{ borderColor: '#C89A2B' }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="mb-1 block text-[13px] font-bold">Title *</span>
              <input className={input} style={{ borderColor: C.line }} maxLength={LIMITS.title} value={edit.title} onChange={e => setEdit(s => ({ ...s, title: e.target.value }))} /></label>
            <label><span className="mb-1 block text-[13px] font-bold">Area</span>
              <select className={input} style={{ borderColor: C.line }} value={edit.area || ''} onChange={e => setEdit(s => ({ ...s, area: e.target.value }))}>
                <option value="">—</option>
                {CONTRIBUTION_AREAS.map(a => <option key={a}>{a}</option>)}
              </select></label>
            <label><span className="mb-1 block text-[13px] font-bold">Status</span>
              <select className={input} style={{ borderColor: C.line }} value={edit.status} onChange={e => setEdit(s => ({ ...s, status: e.target.value }))}>
                {ROLE_STATUSES.map(s => <option key={s} value={s}>{s === 'draft' ? 'Draft (hidden)' : s === 'published' ? 'Published (open)' : 'Closed'}</option>)}
              </select></label>
            <label className="sm:col-span-2"><span className="mb-1 block text-[13px] font-bold">What the volunteer will do</span>
              <textarea rows={4} className={input} style={{ borderColor: C.line }} maxLength={LIMITS.description} value={edit.description || ''} onChange={e => setEdit(s => ({ ...s, description: e.target.value }))} /></label>
            <label className="sm:col-span-2"><span className="mb-1 block text-[13px] font-bold">Requirements</span>
              <textarea rows={3} className={input} style={{ borderColor: C.line }} maxLength={LIMITS.requirements} value={edit.requirements || ''} onChange={e => setEdit(s => ({ ...s, requirements: e.target.value }))} /></label>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className={btn} disabled={busy || edit.title.trim().length < 3} style={{ background: C.green, color: '#fff' }} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
            <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => setEdit(null)}>Cancel</button>
          </div>
        </section>
      )}

      {!d.roles.length && !edit && (
        <p className="rounded-2xl border border-dashed px-5 py-6 text-[14px]" style={{ borderColor: C.line, color: C.muted }}>
          No volunteer roles yet. Create the first one, then set it to Published.
        </p>
      )}

      <ul className="space-y-4">
        {d.roles.map(r => {
          const apps = appsFor(r.id);
          return (
            <li key={r.id} className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[16px] font-black" style={{ color: C.deep }}>{r.title}</div>
                  <div className="mt-0.5 text-[12.5px]" style={{ color: C.muted }}>
                    <span className="font-bold" style={{ color: STATUS_TONE[r.status] || C.muted }}>{r.status}</span>
                    {r.area && ` · ${r.area}`} · {apps.length} applicant{apps.length === 1 ? '' : 's'}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }}
                    onClick={() => setEdit({ id: r.id, title: r.title, area: r.area || '', description: r.description || '', requirements: r.requirements || '', status: r.status })}>Edit</button>
                  <button type="button" className={btn} style={{ background: '#FEF2F2', color: '#B91C1C' }} onClick={() => remove(r)}>Delete</button>
                </div>
              </div>
              {apps.length > 0 && (
                <table className="mt-4 w-full text-[13px]">
                  <thead><tr className="text-left" style={{ color: C.muted }}>
                    <th className="py-1.5 font-semibold">Member</th><th className="py-1.5 font-semibold">Contact</th><th className="py-1.5 font-semibold">Applied</th><th className="py-1.5 font-semibold">Status</th>
                  </tr></thead>
                  <tbody>
                    {apps.map(a => (
                      <tr key={a.id} className="border-t" style={{ borderColor: C.line }}>
                        <td className="py-2"><div className="font-semibold">{a.member?.full_name || '—'}</div><div style={{ color: C.muted }}>{[a.member?.membership_id, a.member?.union_council].filter(Boolean).join(' · ')}</div></td>
                        <td className="py-2" style={{ color: C.muted }}>{[a.member?.mobile, a.member?.email].filter(Boolean).join(' · ') || '—'}</td>
                        <td className="py-2" style={{ color: C.muted }}>{new Date(a.created_at).toLocaleDateString()}</td>
                        <td className="py-2">
                          <select aria-label={`Status for ${a.member?.full_name || 'applicant'}`} className="rounded-lg border px-2 py-1" style={{ borderColor: C.line }}
                            value={a.status} onChange={e => decide(a, e.target.value)}>
                            {APPLICATION_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
