'use client';
import { useCallback, useEffect, useState } from 'react';
import { aGet, aPatch } from './adminApi';
import { SITE_PAGES, ITEM_FIELDS, DEFAULTS, LIMITS } from '@/lib/sitePages';

/* Admin → Website Content → Site Pages.
 *
 * History, Previous Leadership, Literacy / Health / Tourism figures, Help &
 * FAQs, Privacy, Terms and Accessibility. Each is a draft until "Published"
 * is ticked; the website shows only published text. Help, Privacy, Terms and
 * Accessibility have a built-in default that the site shows until then — it
 * can be loaded here as a starting point. */
const C = { deep: '#0A3D2C', green: '#176B49', line: '#E7EAE8', muted: '#5A6660' };
const input = 'w-full rounded-xl border px-3 py-2 text-[14px] outline-none focus:border-[#C89A2B]';
const btn = 'rounded-lg px-3.5 py-2 text-[13px] font-bold disabled:opacity-50';

const FIELD_LABEL = {
  year: 'Year / date', title: 'Title', text: 'What happened',
  name: 'Name', designation: 'Designation', term: 'Term (e.g. 2021–2024)', photo_url: 'Photo link (https://…)', note: 'Note',
  label: 'Indicator', value: 'Figure', source: 'Source (required for statistics)',
  q: 'Question', a: 'Answer',
};
const LONG = ['text', 'a', 'note'];
const ITEM_NAME = { timeline: 'milestone', people: 'person', figures: 'figure', faq: 'question' };

export default function SitePagesTab({ toast }) {
  const [d, setD] = useState(null);
  const [slug, setSlug] = useState(SITE_PAGES[0].slug);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await aGet('/api/admin/site-pages');
    if (!r?.ok) return toast?.(r?.message || 'Could not load site pages.', 'err');
    setD(r);
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const page = d?.pages?.find(p => p.slug === slug);
  useEffect(() => {
    if (!page) return;
    const s = page.stored;
    setF({ intro: s?.intro || '', body: s?.body || '', items: Array.isArray(s?.items) ? s.items : [], published: !!s?.published });
  }, [page]);

  const fields = page ? ITEM_FIELDS[page.kind] || [] : [];
  const setItem = (i, k, v) => setF(s => ({ ...s, items: s.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));
  const move = (i, dir) => setF(s => {
    const items = [...s.items]; const j = i + dir;
    if (j < 0 || j >= items.length) return s;
    [items[i], items[j]] = [items[j], items[i]];
    return { ...s, items };
  });

  async function save(publish) {
    setBusy(true);
    const r = await aPatch('/api/admin/site-pages', { slug, ...f, published: publish });
    setBusy(false);
    if (!r?.ok) return toast?.(r?.message || r?.hint || 'Could not save.', 'err');
    toast?.(r.message || 'Saved.');
    load();
  }

  if (!d) return <p className="p-4 text-sm" style={{ color: C.muted }}>Loading…</p>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[20px] font-black" style={{ color: C.deep }}>Site Pages</h2>
        <p className="mt-1 text-[13.5px]" style={{ color: C.muted }}>
          Pages in the website menu and footer that hold TNR&apos;s own text and figures. Only published pages appear on the website.
        </p>
        {d.needsMigration && (
          <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{d.hint}</p>
        )}
      </div>

      <div role="tablist" aria-label="Site pages" className="flex flex-wrap gap-2">
        {d.pages.map(p => (
          <button key={p.slug} type="button" role="tab" aria-selected={p.slug === slug} onClick={() => setSlug(p.slug)}
            className="rounded-full border px-3.5 py-1.5 text-[13px] font-bold"
            style={p.slug === slug ? { background: C.green, color: '#fff', borderColor: C.green } : { borderColor: C.line, color: C.deep }}>
            {p.title}
            <span className="ml-1.5 text-[11px] font-semibold opacity-80">
              {p.stored?.published ? '● live' : DEFAULTS[p.slug] ? '○ default' : '○ empty'}
            </span>
          </button>
        ))}
      </div>

      {page && f && (
        <section className="rounded-2xl border bg-white p-5" style={{ borderColor: C.line }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16px] font-black">{page.title}</h3>
            <div className="flex gap-2">
              {DEFAULTS[slug] && (
                <button type="button" className={btn} style={{ background: '#F1F4F2', color: C.deep }}
                  onClick={() => { if (window.confirm('Replace the text below with the built-in default?')) setF(s => ({ ...s, ...DEFAULTS[slug] })); }}>
                  Load built-in default
                </button>
              )}
              <a href={page.path} target="_blank" rel="noopener noreferrer" className={btn} style={{ background: '#F1F4F2', color: C.deep }}>View page ↗</a>
            </div>
          </div>
          <p className="mt-1 text-[12.5px]" style={{ color: C.muted }}>
            {page.stored?.published ? 'Live on the website.'
              : DEFAULTS[slug] ? 'Not published — the website shows the built-in default.'
              : 'Not published — the website says this page is being prepared.'}
            {page.stored?.updated_at && ` Last saved ${new Date(page.stored.updated_at).toLocaleString()} by ${page.stored.updated_by || 'admin'}.`}
          </p>

          <label className="mt-4 block">
            <span className="mb-1 block text-[13px] font-bold">Introduction</span>
            <textarea rows={2} maxLength={LIMITS.intro} className={input} style={{ borderColor: C.line }} value={f.intro}
              onChange={e => setF(s => ({ ...s, intro: e.target.value }))} />
          </label>

          <label className="mt-4 block">
            <span className="mb-1 block text-[13px] font-bold">Main text</span>
            <textarea rows={10} maxLength={LIMITS.body} className={`${input} font-mono text-[13px]`} style={{ borderColor: C.line }} value={f.body}
              onChange={e => setF(s => ({ ...s, body: e.target.value }))} />
            <span className="mt-1 block text-[12px]" style={{ color: C.muted }}>
              Leave a blank line between paragraphs. Start a line with <code>## </code> for a heading and <code>- </code> for a bullet. A link to a page on this site can be written as (/membership/apply).
            </span>
          </label>

          {fields.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold">
                  {page.kind === 'figures' ? 'Figures' : page.kind === 'faq' ? 'Questions' : page.kind === 'people' ? 'People' : 'Milestones'} ({f.items.length})
                </span>
                <button type="button" className={btn} style={{ background: C.green, color: '#fff' }}
                  onClick={() => setF(s => ({ ...s, items: [...s.items, Object.fromEntries(fields.map(k => [k, '']))] }))}>
                  + Add {ITEM_NAME[page.kind]}
                </button>
              </div>
              {page.kind === 'figures' && (
                <p className="mt-1 text-[12px]" style={{ color: C.muted }}>Publish only figures you can source — name the survey, department or report and its year.</p>
              )}
              <ol className="mt-3 space-y-3">
                {f.items.map((it, i) => (
                  <li key={i} className="rounded-xl border p-3" style={{ borderColor: C.line }}>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {fields.map(k => (
                        <label key={k} className={LONG.includes(k) ? 'sm:col-span-2' : ''}>
                          <span className="mb-0.5 block text-[12px] font-semibold" style={{ color: C.muted }}>{FIELD_LABEL[k]}</span>
                          {LONG.includes(k)
                            ? <textarea rows={3} className={input} style={{ borderColor: C.line }} value={it[k] || ''} onChange={e => setItem(i, k, e.target.value)} />
                            : <input className={input} style={{ borderColor: C.line }} value={it[k] || ''} onChange={e => setItem(i, k, e.target.value)} />}
                        </label>
                      ))}
                    </div>
                    <div className="mt-2 flex gap-2 text-[12px]">
                      <button type="button" className="font-bold" style={{ color: C.green }} onClick={() => move(i, -1)} disabled={i === 0}>↑ Up</button>
                      <button type="button" className="font-bold" style={{ color: C.green }} onClick={() => move(i, 1)} disabled={i === f.items.length - 1}>↓ Down</button>
                      <button type="button" className="ml-auto font-bold text-red-700"
                        onClick={() => setF(s => ({ ...s, items: s.items.filter((_, j) => j !== i) }))}>Remove</button>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={btn} disabled={busy} style={{ background: C.green, color: '#fff' }} onClick={() => save(true)}>
              {busy ? 'Saving…' : 'Publish'}
            </button>
            <button type="button" className={btn} disabled={busy} style={{ background: '#F1F4F2', color: C.deep }} onClick={() => save(false)}>
              {page.stored?.published ? 'Unpublish (save as draft)' : 'Save draft'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
