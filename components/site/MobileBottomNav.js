'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import {
  House, Newspaper, Bell, CircleUser, LogIn, UserPlus, LayoutDashboard, User, LogOut,
  ShieldCheck, ChevronRight, X,
} from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import { ROLE_NAV } from '@/components/member/MemberShell';
import { roleLabel } from '@/lib/membership/roles';
import { MOBILE_TABS, ACCOUNT_ROUTES } from './navConfig';
import { useMemberSession, useAdminSession, signOutMember } from './memberSession';
import { useUnreadCount, badgeText } from './notificationStore';
import NotificationsPanel from './NotificationsPanel';

/* ── Mobile bottom navigation: HOME | FEED | NOTIFICATIONS | ACCOUNT ─────────
 *
 * A floating pill, as on the Facebook app: rounded ends, inset from the edges
 * of the screen, lifted clear of the iPhone home indicator.
 *
 * Phones only (below md). Tablets and desktops keep the header exactly as it
 * was; the stylesheet hides this bar from 768px up, so it never even flashes
 * there.
 *
 * Rendered by SiteNav, so it appears on exactly the pages that have the public
 * header — and nowhere the member portal or the admin panel have their own.
 *
 * HIDING ON SCROLL is done without React. The bar's visibility is a data
 * attribute written straight onto the element from a scroll handler that runs
 * at most once per frame; the slide itself is a CSS transition. Scrolling a
 * long page re-renders nothing.
 *
 * The bar stays put when hiding it would be wrong:
 *   • near the top of the page, and on first load;
 *   • while the Notifications or Account sheet is open;
 *   • while anything inside the bar has keyboard focus;
 *   • for anyone who has asked their device to reduce motion — a bar sliding
 *     in and out on every scroll is exactly the motion they opted out of.
 * And it steps aside while a text field is being typed into, because on
 * Android a fixed bar rides up on top of the on-screen keyboard and covers
 * the field.
 */

/* Downward travel, in one continuous stroke, before the bar hides (px). Small
   jitters — a thumb resting on the screen — never add up to this. */
const HIDE_AFTER = 28;
/* Upward travel before it returns (px). Small on purpose: scrolling up means
   "where am I", and the bar should answer at once. */
const SHOW_AFTER = 6;
/* Within this distance of the top, the bar is always shown (px). */
const TOP_ZONE = 72;
/* After scrolling stops, the bar comes back on its own (ms). */
const IDLE_SHOW = 900;

const ICONS = { home: House, feed: Newspaper, notifications: Bell, account: CircleUser };
/* The two tabs that open a sheet rather than a page. */
const SHEETS = { notifications: 'Notifications', account: 'Account' };

const isEditable = (el) => !!el && (
  el.isContentEditable
  || (el.tagName === 'INPUT' && !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'file', 'color', 'image']
    .includes((el.getAttribute('type') || 'text').toLowerCase()))
  || el.tagName === 'TEXTAREA'
  || el.tagName === 'SELECT');

export default function MobileBottomNav() {
  const pathname = usePathname() || '/';
  const [sheet, setSheet] = useState(null);       // null | 'notifications' | 'account'
  const [mounted, setMounted] = useState(false);
  const unread = useUnreadCount();
  const barRef = useRef(null);
  const tabRefs = useRef({});
  const openRef = useRef(null);
  openRef.current = sheet;

  useEffect(() => { setMounted(true); }, []);

  /* ── Hide on scroll down, return on scroll up / when scrolling stops ── */
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    let lastY = window.scrollY;
    let travel = 0;            // signed distance of the current stroke
    let hidden = false;
    let typing = false;
    let raf = 0;
    let idle = 0;

    const set = (h) => {
      if (h === hidden) return;
      hidden = h;
      bar.dataset.hidden = h ? 'true' : 'false';
    };
    const mustShow = () => openRef.current || reduce?.matches
      || bar.contains(document.activeElement);

    const onFrame = () => {
      raf = 0;
      const y = window.scrollY;
      const d = y - lastY;
      lastY = y;
      if (typing) return;
      if (y <= TOP_ZONE || mustShow()) { travel = 0; set(false); return; }
      if (d > 0) {
        travel = travel > 0 ? travel + d : d;
        if (travel >= HIDE_AFTER) set(true);
      } else if (d < 0) {
        travel = travel < 0 ? travel + d : d;
        if (-travel >= SHOW_AFTER) set(false);
      }
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(onFrame);
      clearTimeout(idle);
      idle = setTimeout(() => { if (!typing) { travel = 0; set(false); } }, IDLE_SHOW);
    };

    const onFocusIn = (e) => {
      if (isEditable(e.target)) { typing = true; set(true); return; }
      if (bar.contains(e.target)) set(false);
    };
    const onFocusOut = (e) => {
      if (!isEditable(e.target)) return;
      // Focus moving from one field straight to the next is still typing.
      requestAnimationFrame(() => {
        if (isEditable(document.activeElement)) return;
        typing = false;
        set(false);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      cancelAnimationFrame(raf);
      clearTimeout(idle);
    };
  }, []);

  // A sheet open means the bar is in use: always show it.
  useEffect(() => {
    if (sheet && barRef.current) barRef.current.dataset.hidden = 'false';
    const root = document.documentElement;
    if (sheet) root.setAttribute('data-account-sheet', sheet);
    else root.removeAttribute('data-account-sheet');
    return () => root.removeAttribute('data-account-sheet');
  }, [sheet]);

  // A different page means a different context: close any sheet.
  useEffect(() => { setSheet(null); }, [pathname]);

  const close = useCallback((restoreFocus = true) => {
    const was = openRef.current;
    setSheet(null);
    if (restoreFocus && was) requestAnimationFrame(() => tabRefs.current[was]?.focus());
  }, []);
  const closeNoFocus = useCallback(() => close(false), [close]);

  const activeKey = sheet || (MOBILE_TABS.find(t => t.match(pathname))?.key || null);
  const badge = badgeText(unread);

  return (
    <>
      <nav ref={barRef} className="tnr-bnav" data-hidden="false" aria-label="Main">
        <ul className="tnr-bnav-list">
          {MOBILE_TABS.map(t => {
            const Icon = ICONS[t.key];
            const active = activeKey === t.key;
            const isBell = t.key === 'notifications';
            const inner = (
              <>
                <span className="tnr-bnav-ico">
                  <Icon className="tnr-bnav-icon" size={22} strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
                  {isBell && badge && <span className="tnr-badge tnr-bnav-badge" aria-hidden="true">{badge}</span>}
                </span>
                <span className="tnr-bnav-label">{t.label}</span>
              </>
            );
            const label = isBell && unread ? `Notifications, ${unread} unread` : undefined;
            return (
              <li key={t.key} className="tnr-bnav-cell">
                {t.href ? (
                  <a href={t.href} className="tnr-bnav-item" data-active={active ? 'true' : 'false'}
                    aria-current={active && !sheet ? 'page' : undefined}>
                    {inner}
                  </a>
                ) : (
                  <button ref={el => { tabRefs.current[t.key] = el; }} type="button" className="tnr-bnav-item"
                    data-active={active ? 'true' : 'false'} aria-label={label}
                    aria-haspopup="dialog" aria-expanded={sheet === t.key} aria-controls={`tnr-sheet-${t.key}`}
                    onClick={() => (sheet === t.key ? close(false) : setSheet(t.key))}>
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {mounted && createPortal(
        <>
          <Sheet id="tnr-sheet-notifications" title="Notifications" open={sheet === 'notifications'} onClose={close}>
            <NotificationsPanel open={sheet === 'notifications'} onNavigate={closeNoFocus} />
          </Sheet>
          <Sheet id="tnr-sheet-account" title={null} open={sheet === 'account'} onClose={close}>
            <AccountPanel onClose={close} />
          </Sheet>
        </>, document.body)}
    </>
  );
}

/* ── A bottom sheet ─────────────────────────────────────────────────────────
 *
 * A modal dialog that rises from just above the bar. While it is open the page
 * behind cannot be clicked (the backdrop takes the tap and closes the sheet),
 * Escape closes it, Tab stays inside it, and focus goes back to the tab that
 * opened it.
 *
 * It is always in the page once mounted, so it can animate both ways; while
 * closed it is `inert` and hidden from screen readers.
 */
function Sheet({ id, title, open, onClose, children }) {
  const sheetRef = useRef(null);
  const titleId = `${id}-title`;

  useEffect(() => {
    if (!open) return;
    const sheet = sheetRef.current;
    const focusables = () => [...sheet.querySelectorAll('a[href], button:not([disabled])')];
    requestAnimationFrame(() => focusables()[0]?.focus({ preventScroll: true }));

    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(true); return; }
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div className="tnr-sheet-root" data-open={open ? 'true' : 'false'}
      inert={!open} aria-hidden={open ? undefined : 'true'}>
      <div className="tnr-sheet-backdrop" onClick={() => onClose(true)} aria-hidden="true" />
      <div ref={sheetRef} id={id} className="tnr-sheet"
        role="dialog" aria-modal="true" aria-labelledby={titleId}>
        {title ? (
          <div className="tnr-sheet-head">
            <h2 id={titleId} className="tnr-sheet-title">{title}</h2>
            <button type="button" className="tnr-sheet-close" onClick={() => onClose(true)} aria-label="Close">
              <X size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        ) : null}
        {/* A panel that writes its own heading uses this id for it. */}
        <SheetTitleContext.Provider value={titleId}>{children}</SheetTitleContext.Provider>
      </div>
    </div>
  );
}

const SheetTitleContext = createContext(null);

/* ── The Account panel ──────────────────────────────────────────────────────
 *
 * WHAT IT SHOWS comes from the server, never from the token alone: the member
 * record from /api/member/me, and the admin link only when /api/admin/me
 * accepts this browser's admin session. Only the member's own name and
 * membership number appear — nothing a passer-by looking at an unlocked
 * phone could not already see in the portal.
 */
function AccountPanel({ onClose }) {
  const me = useMemberSession();
  const admin = useAdminSession();
  const titleId = useContext(SheetTitleContext);

  // Role shortcuts the member portal already offers this member (e.g. "My
  // University" for a University Ambassador). The pages check access again.
  const roleLinks = me ? (ROLE_NAV[me.role] || []).slice(0, 2) : [];

  return (
    <>
      <div className="tnr-sheet-head">
        <h2 id={titleId} className="tnr-sheet-title">
          {me ? 'Your account' : 'TNR Membership'}
        </h2>
        <button type="button" className="tnr-sheet-close" onClick={() => onClose(true)} aria-label="Close">
          <X size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      {me === undefined && (
        <div className="tnr-sheet-loading" role="status" aria-live="polite">
          <span className="tnr-sheet-spinner" aria-hidden="true" /> Checking your account…
        </div>
      )}

      {me === null && (
        <div className="tnr-sheet-list">
          <SheetLink href={ACCOUNT_ROUTES.login} icon={LogIn} title="Login"
            text="Access your TNR Member Portal" onClose={onClose} />
          <SheetLink href={ACCOUNT_ROUTES.register} icon={UserPlus} title="Register"
            text="Become a TNR Member" onClose={onClose} primary />
        </div>
      )}

      {me && (
        <>
          <div className="tnr-sheet-who">
            <Avatar src={me.photo_url} gender={me.gender} name={me.full_name || 'Member'}
              className="w-11 h-11 shrink-0" />
            <div className="min-w-0">
              <div className="tnr-sheet-name">{me.full_name || 'TNR Member'}</div>
              <div className="tnr-sheet-meta">
                {[me.membership_id, roleLabel(me.role)].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>
          <div className="tnr-sheet-list">
            <SheetLink href={ACCOUNT_ROUTES.portal} icon={LayoutDashboard} title="My Portal"
              text="Your dashboard and tools" onClose={onClose} primary />
            {roleLinks.map(([label, href]) => (
              <SheetLink key={href} href={href} icon={ChevronRight} title={label} onClose={onClose} compact />
            ))}
            <SheetLink href={ACCOUNT_ROUTES.profile} icon={User} title="My Profile"
              text="Details, photo and privacy" onClose={onClose} />
            <button type="button" className="tnr-sheet-item tnr-sheet-item--danger"
              onClick={() => signOutMember('/')}>
              <span className="tnr-sheet-ico"><LogOut size={18} strokeWidth={2.2} aria-hidden="true" /></span>
              <span className="tnr-sheet-txt"><span className="tnr-sheet-t">Logout</span></span>
            </button>
          </div>
        </>
      )}

      {admin && (
        <div className="tnr-sheet-list tnr-sheet-list--admin">
          <SheetLink href={ACCOUNT_ROUTES.admin} icon={ShieldCheck} title="Admin Panel"
            text={admin.username ? `Signed in as ${admin.username}` : 'Administration'} onClose={onClose} />
        </div>
      )}
    </>
  );
}

function SheetLink({ href, icon: Icon, title, text, onClose, primary = false, compact = false }) {
  return (
    <a href={href} onClick={() => onClose(false)}
      className={`tnr-sheet-item${primary ? ' tnr-sheet-item--primary' : ''}${compact ? ' tnr-sheet-item--compact' : ''}`}>
      <span className="tnr-sheet-ico"><Icon size={compact ? 16 : 18} strokeWidth={2.2} aria-hidden="true" /></span>
      <span className="tnr-sheet-txt">
        <span className="tnr-sheet-t">{title}</span>
        {text && <span className="tnr-sheet-d">{text}</span>}
      </span>
    </a>
  );
}
