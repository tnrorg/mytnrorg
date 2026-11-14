'use client';
import { Bell } from 'lucide-react';
import { useUnreadCount, badgeText } from './notificationStore';
import { ACCOUNT_ROUTES } from './navConfig';

/* The member's notifications, from the header — on tablets.
 *
 * Phones have the Notifications tab in the bottom bar instead, so this is
 * hidden below md (two bells on one small screen is one too many), and the
 * desktop header keeps its account menu exactly as it was (hidden from xl).
 *
 * NOT A SECOND NOTIFICATION SYSTEM. The count is the shared one from
 * notificationStore.js — the same number the bottom bar shows — and the bell
 * opens the member portal's own Notifications page.
 *
 * Signed-in members only. A visitor has no notifications of their own.
 */
export default function NotificationBell({ className = '' }) {
  const unread = useUnreadCount();
  if (unread === null) return null;
  const label = unread ? `Notifications, ${unread} unread` : 'Notifications';

  return (
    <a href={ACCOUNT_ROUTES.notifications} aria-label={label} title="Notifications"
      className={`relative h-10 w-10 place-items-center rounded-full text-white/80
        transition-colors duration-micro hover:bg-white/10 hover:text-white ${className}`}>
      <Bell size={18} strokeWidth={2} aria-hidden="true" />
      {unread > 0 && (
        <span aria-hidden="true" className="tnr-badge absolute right-0.5 top-0.5">{badgeText(unread)}</span>
      )}
    </a>
  );
}
