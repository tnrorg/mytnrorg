import { CONTACT_COLOR } from '@/lib/certificateDefaults';

/* The contact line (black) along the bottom of TNR certificates:
 *
 *   ─────────────────────────────────────────────
 *        🌐 www.mytnr.org   |   ✉ info@mytnr.org
 *
 * Sized in millimetres so it prints at the same size as the letters drawn by
 * lib/documents/letterLayout.js. Icons are inline SVG (no icon font, so they
 * survive the print window). Renders nothing when switched off or empty. */
export default function ContactLine({ website, email, show = true, gold = '#C9A227', bottom = '12mm', side = '18mm' }) {
  if (show === false || (!website && !email)) return null;
  const icon = { width: '4.2mm', height: '4.2mm', flex: 'none' };
  return (
    <div style={{ position: 'absolute', left: side, right: side, bottom, pointerEvents: 'none' }}>
      <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${gold}88 12%, ${gold}88 88%, transparent)` }} />
      <div style={{ marginTop: '2mm', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '5mm',
        color: CONTACT_COLOR, fontSize: '10pt', fontWeight: 700, letterSpacing: '0.01em' }}>
        {website && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2mm' }}>
            <svg viewBox="0 0 24 24" style={icon} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" /><ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
              <path d="M2.5 12h19M4 7h16M4 17h16" />
            </svg>
            {website}
          </span>
        )}
        {website && email && <span aria-hidden="true" style={{ fontWeight: 400, opacity: 0.9 }}>|</span>}
        {email && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2mm' }}>
            <svg viewBox="0 0 24 24" style={icon} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="2.5" y="5" width="19" height="14" rx="1.5" /><path d="M3 6l9 7 9-7" />
            </svg>
            {email}
          </span>
        )}
      </div>
    </div>
  );
}
