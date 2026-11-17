import { headers } from 'next/headers';
import SiteNav from '@/components/site/SiteNav';
import SiteFooter from '@/components/site/SiteFooter';
import { supabaseAdmin } from '@/lib/supabaseServer';
import { verifyToken, verifyLimited } from '@/lib/endorsementsServer';
import { fmtDate, ORG } from '@/lib/endorsements';

/* /verify/document/<token> — where the QR code on every issued TNR letter points.
 *
 * Rendered on the server from the authoritative database record each time:
 * a screenshot of this page, or of the QR code, proves nothing — scanning
 * the code on the paper and reading THIS page on www.mytnr.org does. Shows
 * only what a recipient needs to trust the letter in front of them. */

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Verify a TNR Document',
  robots: { index: false, follow: false },
};

const TONE = {
  Valid:      { fg: '#065F46', bg: '#ECFDF5', ring: '#A7F3D0', icon: '✓', head: 'Valid TNR document' },
  Revoked:    { fg: '#9F1239', bg: '#FFF1F2', ring: '#FECDD3', icon: '✕', head: 'This document has been REVOKED' },
  'Not Found':{ fg: '#92400E', bg: '#FFFBEB', ring: '#FDE68A', icon: '?', head: 'No matching TNR document' },
  Limited:    { fg: '#374151', bg: '#F3F4F6', ring: '#E5E7EB', icon: '…', head: 'Too many checks — please wait a minute' },
};

export default async function VerifyDocument({ params }) {
  const { token } = await params;
  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
  let r;
  if (verifyLimited(ip)) r = { found: false, status: 'Limited' };
  else {
    try { r = await verifyToken(supabaseAdmin(), token); }
    catch { r = { found: false, status: 'Not Found' }; }
  }
  const t = TONE[r.status] || TONE['Not Found'];

  const Row = ({ k, v }) => v ? (
    <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-4 py-2.5 border-b border-gray-100 last:border-0">
      <dt className="sm:w-44 shrink-0 text-[12px] font-bold uppercase tracking-wider text-gray-500">{k}</dt>
      <dd className="text-[15px] font-semibold text-[#0B3D2E] break-words">{v}</dd>
    </div>
  ) : null;

  return (
    <main id="main" className="light-page min-h-screen flex flex-col bg-[#FBFCFB]" style={{ color: '#15231D', fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' }}>
      <SiteNav />
      <section className="flex-1 w-full max-w-xl mx-auto px-4 py-12">
        <div className="text-center">
          <div className="text-[11px] font-black tracking-[0.2em] text-[#0B3D2E]">{ORG.line1}</div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black text-[#0B3D2E]">Document Verification</h1>
          <div className="mx-auto mt-2 h-[2px] w-24 bg-[#C9A227]" />
        </div>

        <div className="mt-8 rounded-2xl border p-5 sm:p-6 shadow-sm" style={{ background: t.bg, borderColor: t.ring }} role="status">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-10 h-10 rounded-full text-white text-lg font-black" style={{ background: t.fg }} aria-hidden="true">{t.icon}</span>
            <div>
              <div className="text-lg font-black" style={{ color: t.fg }}>{t.head}</div>
              <div className="text-[13px]" style={{ color: t.fg }}>
                {r.status === 'Valid' && 'This letter was issued by TNR and has not been revoked.'}
                {r.status === 'Revoked' && 'TNR has withdrawn this letter. It must not be relied on.'}
                {r.status === 'Not Found' && 'This code does not match any letter issued by TNR. The document may be altered or not genuine.'}
                {r.status === 'Limited' && 'Verification is rate-limited to protect members’ privacy.'}
              </div>
            </div>
          </div>
        </div>

        {r.found && (
          <dl className="mt-5 rounded-2xl bg-white border border-gray-100 shadow-sm px-5 sm:px-6 py-2">
            <Row k="Issued by" v={r.organization} />
            <Row k="Document" v={r.document_type} />
            <Row k="Reference" v={r.reference} />
            <Row k="Issued to" v={r.member_name || 'Withheld by TNR'} />
            <Row k="Issue date" v={fmtDate(r.issue_date)} />
            <Row k="Authority" v={r.issuing_authority} />
            <Row k="Status" v={r.status === 'Valid' ? 'Valid' : `Revoked on ${fmtDate(r.revoked_at)}`} />
            {r.status === 'Revoked' && <Row k="Reason" v={r.revocation_reason} />}
            {r.replaced_by && <Row k="Replaced by" v={r.replaced_by} />}
          </dl>
        )}

        <p className="mt-6 text-[12.5px] leading-relaxed text-gray-500 text-center">
          Check that the details above match the letter you were given, and that this page is on
          <b> www.mytnr.org</b>. A copy of this page or of the QR code is not proof on its own —
          scan the code on the letter itself. Questions: <a className="underline" href="/contact">contact TNR</a>.
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
