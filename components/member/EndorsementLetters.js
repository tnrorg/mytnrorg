'use client';
import { useEffect, useState } from 'react';
import { mGet } from '@/components/member/memberApi';
import { fmtDate } from '@/lib/endorsements';
import { layoutToSvg, layoutToJpg, saveBlob } from '@/components/documents/letterClient';

/* Member Portal → Certificates & Documents → Endorsement Letters.
 *
 * The member's issued letters: preview, PDF and JPG. The documents themselves
 * cannot be changed here — they are the files TNR issued. A revoked letter is
 * marked REVOKED in red, its preview is overlaid with it, and it can no longer
 * be downloaded (a fresh copy would only be presented as valid).
 *
 * Renders nothing at all until the member has at least one letter, so the
 * page is unchanged for everyone else. */

const G = '#0B3D2E', GR = '#0B6B4F', GOLD = '#C9A227';

export default function EndorsementLetters() {
  const [d, setD] = useState(null);
  const [open, setOpen] = useState(null);     // { letter, svg }
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { mGet('/api/member/endorsements').then(r => setD(r?.ok ? r : { letters: [] })).catch(() => setD({ letters: [] })); }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#endorsements' && d?.letters?.length) {
      document.getElementById('endorsements')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [d]);

  if (!d?.letters?.length) return null;

  const fileName = (l, f) => `TNR-${l.title.includes('Verification') ? 'Membership-Verification' : 'Endorsement'}-${String(l.reference_no || '').replace(/[^A-Za-z0-9-]+/g, '-')}.${f}`;

  const preview = async (l) => {
    setBusy(`p${l.id}`); setErr('');
    try {
      const r = await mGet(`/api/member/endorsements/${l.id}/file?format=layout`);
      if (!r?.ok || !r.layout) throw new Error(r?.message || 'Preview unavailable.');
      setOpen({ letter: l, svg: await layoutToSvg(r.layout, r.images) });
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const download = async (l, format) => {
    setBusy(`${format}${l.id}`); setErr('');
    try {
      const r = await mGet(`/api/member/endorsements/${l.id}/file?format=${format}`);
      if (r?.ok && r.url) { window.location.href = r.url; return; }
      if (format === 'jpg' && r?.fallback === 'layout') {
        const lay = await mGet(`/api/member/endorsements/${l.id}/file?format=layout`);
        if (lay?.ok && lay.layout) { saveBlob(await layoutToJpg(lay.layout, lay.images), fileName(l, 'jpg')); return; }
      }
      throw new Error(r?.message || 'Download unavailable.');
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };

  return (
    <section id="endorsements" className="mt-10 scroll-mt-24">
      <h2 className="text-xl font-black" style={{ color: G }}>Endorsement Letters</h2>
      <p className="mt-1 text-sm text-gray-500">Official letters TNR has issued to you. Each carries a QR code that anyone can scan to check it on www.mytnr.org.</p>
      {err && <p className="mt-3 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">{err}</p>}

      <div className="mt-4 grid sm:grid-cols-2 gap-4">
        {d.letters.map(l => {
          const revoked = l.status === 'revoked';
          return (
            <article key={l.id} className="rounded-2xl bg-white border shadow-sm p-5" style={{ borderColor: revoked ? '#FECACA' : '#E7EAE8' }}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: GOLD }}>{l.purpose}</div>
                  <h3 className="mt-0.5 text-[16px] font-black" style={{ color: G }}>{l.title}</h3>
                </div>
                <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wider"
                  style={revoked ? { background: '#FEE2E2', color: '#991B1B' } : { background: '#D1FAE5', color: '#065F46' }}>
                  {revoked ? 'Revoked' : 'Valid'}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                <dt className="text-gray-500">Reference</dt><dd className="font-mono font-bold text-gray-800">{l.reference_no}</dd>
                <dt className="text-gray-500">Issued</dt><dd className="text-gray-800">{fmtDate(l.issue_date)}</dd>
                {l.recipient_org && <><dt className="text-gray-500">Addressed to</dt><dd className="text-gray-800">{l.recipient_org}</dd></>}
                {l.signatory && <><dt className="text-gray-500">Signed by</dt><dd className="text-gray-800">{l.signatory}</dd></>}
              </dl>
              {revoked && (
                <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[12.5px] font-bold text-red-800">
                  Revoked on {fmtDate(l.revoked_at)}{l.revocation_reason ? ` — ${l.revocation_reason}` : ''}. It is no longer valid and verifies as revoked.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => preview(l)} disabled={!!busy}
                  className="px-4 py-2 rounded-xl text-sm font-bold border disabled:opacity-50" style={{ borderColor: '#D9DED9', color: G }}>
                  {busy === `p${l.id}` ? 'Opening…' : 'Preview'}
                </button>
                {!revoked && <>
                  <button type="button" onClick={() => download(l, 'pdf')} disabled={!!busy}
                    className="px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{ background: `linear-gradient(180deg,${GR},${G})` }}>
                    {busy === `pdf${l.id}` ? 'Preparing…' : 'Download PDF'}
                  </button>
                  <button type="button" onClick={() => download(l, 'jpg')} disabled={!!busy}
                    className="px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{ background: `linear-gradient(180deg,${GR},${G})` }}>
                    {busy === `jpg${l.id}` ? 'Preparing…' : 'Download JPG'}
                  </button>
                </>}
              </div>
            </article>
          );
        })}
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] bg-black/60 p-3 sm:p-6 overflow-y-auto" role="dialog" aria-modal="true" aria-label={`${open.letter.title} preview`}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
          <div className="mx-auto max-w-5xl">
            <div className="mb-2 flex items-center justify-between gap-2 text-white">
              <div className="text-sm font-bold">{open.letter.title} · {open.letter.reference_no}</div>
              <button type="button" onClick={() => setOpen(null)} className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold" autoFocus>Close</button>
            </div>
            <div className="relative">
              <div className="w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:bg-white [&>svg]:shadow-2xl" dangerouslySetInnerHTML={{ __html: open.svg }} />
              {open.letter.status === 'revoked' && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <span className="rotate-[-18deg] rounded-xl border-4 border-red-700 px-6 py-2 text-3xl sm:text-6xl font-black tracking-widest text-red-700/80 bg-white/40">REVOKED</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
