'use client';
import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { useMemberSession } from './memberSession';
import { ACCOUNT_ROUTES } from './navConfig';

/* The member's notifications, from the public header.
 *
 * NOT A SECOND NOTIFICATION SYSTEM. The count comes from the same endpoint the
 * member portal's sidebar badge uses, and the bell opens the portal's own
 * Notifications page — where reading them marks them read. Nothing here
 * stores, marks or deletes anything.
 *
 * Signed-in members only. A visitor has no notifications to read, and a bell
 * that only ever leads to a login page would be a control that lies about
 * what it does. Until the session is known nothing is drawn; the bell then
 * appears beside the search icon. That one-icon shift is the cost of not
 * guessing who is signed in.
 *
 * The number shown is the real unread count from the server, or no badge at
 * all — never a placeholder.
 */
export default function NotificationBell({ className = '' }) {
  const me = useMemberSession();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!me) return;
    let live = true;
    const load = () => {
      let token = null;
      try { token = localStorage.getItem('tnr_member_token'); } catch { /* storage blocked */ }
      if (!token) return;
      fetch('/api/member/notifications', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .then(j => { if (live && j?.ok) setUnread(Number(j.unread) || 0); })
        .catch(() => { /* leave the badge as it was */ });
    };
    load();
    // The portal's Notifications page fires this after marking things read.
    window.addEventListener('tnr-notifications-read', load);
    return () => { live = false; window.removeEventListener('tnr-notifications-read', load); };
  }, [me]);

  if (!me) return null;
  const label = unread ? `Notifications, ${unread} unread` : 'Notifications';

  return (
    <a href={ACCOUNT_ROUTES.notifications} aria-label={label} title="Notifications"
      className={`relative grid h-10 w-10 place-items-center rounded-full text-white/80
        transition-colors duration-micro hover:bg-white/10 hover:text-white ${className}`}>
      <Bell size={18} strokeWidth={2} aria-hidden="true" />
      {unread > 0 && (
        <span aria-hidden="true"
          className="absolute right-1 top-1 min-w-[17px] h-[17px] rounded-full px-1 text-[10px] font-extrabold
            leading-[17px] text-center text-[#0A3D2C]"
          style={{ background: '#E6C36A', boxShadow: '0 0 0 2px #0A3D2C' }}>
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </a>
  );
}
