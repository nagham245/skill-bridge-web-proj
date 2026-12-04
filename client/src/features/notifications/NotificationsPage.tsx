import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { BellOff, CheckCheck } from 'lucide-react';
import { notificationsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { Card, PageHeader, Pagination, Segmented } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/components/ui/cn';
import { formatDateTime, timeAgo } from '@/lib/format';
import { NOTIFICATION_TYPE_LABEL } from '@/lib/labels';
import { NOTIFICATION_ICON, NOTIFICATION_TONE, useNotificationActions } from './shared';

export default function NotificationsPage() {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const query = { page, limit: 20, unread: filter === 'unread' ? ('true' as const) : undefined };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.notifications(query), queryFn: () => notificationsApi.list(query) });
  const { markRead, markAll } = useNotificationActions();

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Invitations, task changes, messages and deadlines from your projects."
        actions={
          <Button variant="secondary" icon={<CheckCheck className="size-4" />} onClick={() => markAll.mutate()} loading={markAll.isPending} disabled={!data?.unreadCount}>
            Mark all as read
          </Button>
        }
      />
      <div className="mb-4 flex items-center justify-between gap-3">
        <Segmented
          label="Filter notifications"
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: `Unread${data?.unreadCount ? ` (${data.unreadCount})` : ''}` },
          ]}
        />
      </div>
      <Card>
        {isPending ? (
          <SkeletonRows className="p-4" rows={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.notifications.length === 0 ? (
          <EmptyState icon={<BellOff className="size-5" />} title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'} description="When something happens in your projects, it shows up here in real time." />
        ) : (
          <ul className="divide-y divide-line">
            {data.notifications.map((n) => {
              const Icon = NOTIFICATION_ICON[n.type];
              return (
                <li key={n.id} className={cn('flex gap-4 px-4 py-4 sm:px-5', !n.isRead && 'bg-brand-500/[0.04]')}>
                  <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', NOTIFICATION_TONE[n.type])}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{NOTIFICATION_TYPE_LABEL[n.type]}</Badge>
                      <span className="text-xs text-ink-3" title={formatDateTime(n.createdAt)}>
                        {timeAgo(n.createdAt)}
                      </span>
                      {!n.isRead && <span className="size-2 rounded-full bg-brand-400" aria-label="Unread" />}
                    </div>
                    <p className={cn('mt-1.5 text-sm', n.isRead ? 'text-ink-2' : 'text-ink')}>{n.message}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
                    {n.link && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          if (!n.isRead) markRead.mutate(n.id);
                          navigate(n.link!);
                        }}
                      >
                        Open
                      </Button>
                    )}
                    {!n.isRead && (
                      <Button size="sm" variant="ghost" onClick={() => markRead.mutate(n.id)} disabled={markRead.isPending && markRead.variables === n.id}>
                        Mark read
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </>
  );
}
