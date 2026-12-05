import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { Bell } from 'lucide-react';
import { Menu } from '@/components/ui/Menu';
import { IconButton } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Feedback';
import { cn } from '@/components/ui/cn';
import { notificationsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { timeAgo } from '@/lib/format';
import { NOTIFICATION_ICON, NOTIFICATION_TONE, useNotificationActions } from './shared';

export function NotificationBell() {
  const navigate = useNavigate();
  const { data, isPending, isError } = useQuery({ queryKey: qk.notifications({ bell: true }), queryFn: () => notificationsApi.list({ limit: 6 }) });
  const { markRead, markAll } = useNotificationActions();
  const unread = data?.unreadCount ?? 0;

  return (
    <Menu
      className="w-[min(92vw,380px)] p-0"
      trigger={({ toggle, open }) => (
        <IconButton label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onClick={toggle} aria-expanded={open} className="relative">
          <Bell className="size-[18px]" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-brand-500 px-1 text-[10px] leading-4 font-semibold text-on-brand ring-2 ring-canvas">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </IconButton>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {unread > 0 && (
              <button className="text-xs font-medium text-brand-300 hover:text-brand-200" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
                Mark all as read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto p-1.5">
            {isPending && (
              <div className="p-6 text-center">
                <Spinner />
              </div>
            )}
            {isError && <p className="p-6 text-center text-sm text-ink-3">Could not load notifications.</p>}
            {data && data.notifications.length === 0 && <p className="p-6 text-center text-sm text-ink-3">You are all caught up.</p>}
            {data?.notifications.map((n) => {
              const Icon = NOTIFICATION_ICON[n.type];
              return (
                <button
                  key={n.id}
                  role="menuitem"
                  onClick={() => {
                    close();
                    if (!n.isRead) markRead.mutate(n.id);
                    navigate(n.link || '/notifications');
                  }}
                  className={cn('flex w-full gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.04]', !n.isRead && 'bg-brand-500/[0.06]')}
                >
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', NOTIFICATION_TONE[n.type])}>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('line-clamp-2 text-[13px]', n.isRead ? 'text-ink-2' : 'text-ink')}>{n.message}</span>
                    <span className="mt-0.5 block text-[11px] text-ink-3">{timeAgo(n.createdAt)}</span>
                  </span>
                  {!n.isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-400" aria-label="Unread" />}
                </button>
              );
            })}
          </div>
          <Link to="/notifications" onClick={close} className="block border-t border-line py-2.5 text-center text-[13px] font-medium text-brand-300 hover:text-brand-200">
            View all notifications
          </Link>
        </div>
      )}
    </Menu>
  );
}
