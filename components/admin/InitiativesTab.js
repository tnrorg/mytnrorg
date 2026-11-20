'use client';
import { useCallback, useEffect, useState } from 'react';
import { aGet, aPatch, aPost, aDel } from './adminApi';
import MediaUpload from './MediaUpload';
import { INITIATIVES, LIMITS } from '@/lib/initiatives';

/* Admin → Website Content → Initiatives.
 *
 * One tab per initiative: the page text (tagline, about, "What we do" points,
 * how to get involved, cover photo) and its activities — programmes, events,
 * drives — each a draft until "Published" is ticked. The public pages read
 * only published activities; related opportunities and member interest fill
 * themselves in from existing records. For Projects & Impact the "activities"
 * ARE TNR's own projects — nothing comes from Roundu Statistics. */
const C = { deep: '#0A3D2C', green: '#176B49', line: '#E7EAE8', muted: '#5A6660' };
const input = 'w-full rounded-xl border px-3 py-2 text-[14px] outline-none focus:border-[#C89A2B]';
const btn = 'rounded-lg px-3.5 py-2 text-[13px] font-bold disabled:opacity-50';
const BLANK_ACT = { title: '', description: '', activity_date: '', location: '', link_url: '', published: false, image_data: '', image_url: null };

export default function InitiativesTab({ toast }) {
  const [d, setD] = useState(null);
  const [slug, setSlug] = useState(INITIATIVES[0].slug);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [act, setAct] = useState(null);       // activity being edited / added
  const isProjects = slug === 'projects';
  const noun = isProjects ? 'project' : 'activity';

  const load = useCallback(async () => {
    const r = await aGet('/api/admin/initiatives');
    if (!r?.ok) return toast?.(r?.message || 'Could not load initiatives.', 'err');
    setD(r);
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const i = d?.initiatives?.find(x => x.slug === slug);
    if (i) setForm({ tagline: i.tagline || '', about: i.about || '', focus: (i.focus || []).join('\n'),
      contact_note: i.contact_note || '', cover_url: i.cover_url || null, cover_data: '' });
    setAct(null);
  }, [d, slug]);

  const saveText = async () => {
    setBusy(true);
    const body = { slug, tagline: form.tagline, about: form.about, focus: form.focus.split('\n'), contact_note: form.contact_note };
    if (form.cover_data) body.cover_data = form.cover_data;
    else if (!form.cover_url) body.cover_url = null;
    const r = await aPatch('/api/admin/initiatives', body);
    setBusy(false);
    if (!r?.ok) return toast?.([r?.message, r?.detail].filter(Boolean).join(' '), 'err');
    toast?.('Saved. The public page is updated.');
    load();
  };

  const saveAct = async () => {
    setBusy(true);
    const body = { ...act, initiative_slug: slug };
    if (!act.image_data) delete body.image_data;
    const r = act.id
      ? await aPatch(`/api/admin/initiatives/activities/${act.id}`, body)
      : await aPost('/api/admin/initiatives/activities', body);
    setBusy(false);
    if (!r?.ok) return toast?.(r?.message || 'Could not save the activity.', 'err');
    toast?.(act.published ? 'Activity saved and published.' : 'Activity saved as a draft.');
    setAct(null); load();
  };
  const togglePublish = async (a) => {
    const r = await aPatch(`/api/admin/initiatives/activities/${a.id}`, { published: !a.published });
    if (!r?.ok) return toast?.(r?.message || 'Could not update.', 'err');
    toast?.(a.published ? 'Unpublished.' : 'Published.'); load();
  };
  const remove = async (a) => {
    if (!confirm(`Delete “${a.title}”? This cannot be undone.`)) return;
    const r = await aDel(`/api/admin/initiatives/activities/${a.id}`);
    if (!r?.ok) return toast?.(r?.message || 'Could not delete.', 'err');
    toast?.('Deleted.'); load();
  };

  if (!d) return <p className="text-[14px] text-gray-500">Loading…</p>;
  const acts = (d.activities || []).filter(a => a.initiative_slug === slug);
  const def = INITIATIVES.find(x => x.slug === slug);

  return (
    <div className="tnr-doc-light mx-auto max-w-5xl" style={{ color: C.deep }}>
      <div className="mb-4">
        <div className="text-[11px] font-black uppercase tracking-[.18em] text-[#8A6A12]">Website Content</div>
        <h2 className="text-[22px] font-black">Initiatives</h2>
        <p className="text-[13.5px]" style={{ color: C.muted }}>
          The pages under Initiatives in the main menu. Write each page’s text and add its activities; activities appear on the website once published.
        </p>
      </div>
      {d.needsMigration && (
        <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">
          Run <code>supabase/migration_initiatives.sql</code> in Supabase before saving — until then the pages show only their built-in taglines.
        </p>
      )}

      <div role="tablist" className="mb-5 flex flex-wrap gap-1.5">
        {INITIATIVES.map(i => (
          <button key={i.slug} type="button" role="tab" aria-selected={slug === i.slug} onClick={() => setSlug(i.slug)}
            className="rounded-xl px-3 py-1.5 text-[13px] font-bold"
            style={slug === i.slug ? { background: C.deep, color: '#fff' } : { background: '#F1F4F2', color: C.deep }}>
            {i.title}
            <span className="ml-1.5 opacity-60">{(d.activities || []).filter(a => a.initiative_slug === i.slug).length}</span>
          </button>
        ))}
      </div>

      {form && (
        <section className="mb-6 rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16px] font-black">Page text — {def.title}</h3>
            <a href={`/initiatives/${slug}`} target="_blank" rel="noopener noreferrer" className="text-[13px] font-bold underline" style={{ color: C.green }}>
              View public page ↗
            </a>
          </div>
          <div className="mt-4 grid gap-4">
            <Lbl t="Tagline (one line under the title)">
              <input className={input} style={{ borderColor: C.line }} value={form.tagline} maxLength={LIMITS.tagline}
                onChange={e => setForm(s => ({ ...s, tagline: e.target.value }))} />
            </Lbl>
            <Lbl t="About this initiative" hint="Separate paragraphs with a blank line.">
              <textarea rows={7} className={input} style={{ borderColor: C.line }} value={form.about} maxLength={LIMITS.about}
                onChange={e => setForm(s => ({ ...s, about: e.target.value }))} />
            </Lbl>
            <Lbl t="What we do" hint={`One point per line (up to ${LIMITS.focusCount}).`}>
              <textarea rows={5} className={input} style={{ borderColor: C.line }} value={form.focus}
                onChange={e => setForm(s => ({ ...s, focus: e.target.value }))} />
            </Lbl>
            <Lbl t="How to get involved" hint="Shown in the “Get involved” box. Leave empty for the standard wording.">
              <textarea rows={3} className={input} style={{ borderColor: C.line }} value={form.contact_note} maxLength={LIMITS.contact}
                onChange={e => setForm(s => ({ ...s, contact_note: e.target.value }))} />
            </Lbl>
            <Lbl t="Cover photo (optional)">
              <MediaUpload folder="initiatives" accept="image/*" value={form.cover_url}
                onChange={({ data, url }) => setForm(s => ({ ...s, cover_data: data || '', cover_url: url || null }))}
                onError={m => toast?.(m, 'err')} />
            </Lbl>
          </div>
          <div className="mt-4">
            <button type="button" className={btn} disabled={busy} style={{ background: C.green, color: '#fff' }} onClick={saveText}>
              {busy ? 'Saving…' : 'Save page text'}
            </button>
          </div>
        </section>
      )}

      <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[16px] font-black">{isProjects ? 'TNR projects' : 'Activities'} ({acts.length})</h3>
          {!act && (
            <button type="button" className={btn} style={{ background: C.green, color: '#fff' }} onClick={() => setAct({ ...BLANK_ACT })}>
              + Add {noun}
            </button>
          )}
        </div>

        {act && (
          <div className="mt-4 rounded-xl border p-4" style={{ borderColor: '#C89A2B' }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Lbl t="Title *" className="sm:col-span-2">
                <input className={input} style={{ borderColor: C.line }} value={act.title} maxLength={LIMITS.title}
                  onChange={e => setAct(s => ({ ...s, title: e.target.value }))} />
              </Lbl>
              <Lbl t="Date">
                <input type="date" className={input} style={{ borderColor: C.line }} value={act.activity_date || ''}
                  onChange={e => setAct(s => ({ ...s, activity_date: e.target.value }))} />
              </Lbl>
              <Lbl t="Location">
                <input className={input} style={{ borderColor: C.line }} value={act.location || ''} maxLength={LIMITS.location}
                  placeholder="e.g. Govt. High School, Tormik" onChange={e => setAct(s => ({ ...s, location: e.target.value }))} />
              </Lbl>
              <Lbl t="Description" className="sm:col-span-2">
                <textarea rows={4} className={input} style={{ borderColor: C.line }} value={act.description || ''} maxLength={LIMITS.description}
                  onChange={e => setAct(s => ({ ...s, description: e.target.value }))} />
              </Lbl>
              <Lbl t="Link (optional)">
                <input className={input} style={{ borderColor: C.line }} value={act.link_url || ''} placeholder="https://…"
                  onChange={e => setAct(s => ({ ...s, link_url: e.target.value }))} />
              </Lbl>
              <Lbl t="Photo (optional)">
                <MediaUpload folder="initiatives" accept="image/*" value={act.image_url}
                  onChange={({ data, url }) => setAct(s => ({ ...s, image_data: data || '', image_url: url || null }))}
                  onError={m => toast?.(m, 'err')} />
              </Lbl>
            </div>
            <label className="mt-3 flex items-center gap-2 text-[14px] font-semibold">
              <input type="checkbox" checked={act.published} onChange={e => setAct(s => ({ ...s, published: e.target.checked }))} />
              Published — show on the website
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" className={btn} disabled={busy || act.title.trim().length < 3} style={{ background: C.green, color: '#fff' }} onClick={saveAct}>
                {busy ? 'Saving…' : act.id ? 'Save changes' : `Add ${noun}`}
              </button>
              <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => setAct(null)}>Cancel</button>
            </div>
          </div>
        )}

        {acts.length ? (
          <ul className="mt-4 divide-y" style={{ borderColor: C.line }}>
            {acts.map(a => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
                {a.image_url && <img src={a.image_url} alt="" className="h-12 w-16 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{a.title}</span>
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                      style={a.published ? { background: '#E6F4EE', color: C.green } : { background: '#F3F4F6', color: '#4B5563' }}>
                      {a.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <div className="text-[12.5px]" style={{ color: C.muted }}>{[a.activity_date, a.location].filter(Boolean).join(' · ') || 'No date'}</div>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => togglePublish(a)}>
                    {a.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }}
                    onClick={() => setAct({ ...BLANK_ACT, ...a, activity_date: a.activity_date || '', image_data: '' })}>Edit</button>
                  <button type="button" className={btn} style={{ background: '#FDECEA', color: '#B42318' }} onClick={() => remove(a)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        ) : !act && (
          <p className="mt-3 text-[13.5px]" style={{ color: C.muted }}>{isProjects
            ? 'No projects yet. Add a project TNR has carried out; tick Published to show it on the website.'
            : `No activities yet. Add the first programme, event or drive for ${def.title}.`}</p>
        )}
      </section>
    </div>
  );
}

function Lbl({ t, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[12.5px] font-bold">{t}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-gray-500">{hint}</span>}
    </label>
  );
}
