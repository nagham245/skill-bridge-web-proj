import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AlertTriangle, FolderKanban, Mail, MessageSquare, Paperclip, Tags, Users, CheckSquare } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { Card, CardHeader, PageHeader, StatCard } from '@/components/ui/Layout';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { BarList, ProgressRing, StatusBar } from '@/components/charts/Charts';
import { formatBytes, formatDateTime, pct } from '@/lib/format';
import { INVITATION_STATUS_LABEL, PROJECT_STATUSES, PROJECT_STATUS_LABEL, ROLES, ROLE_LABEL } from '@/lib/labels';
import type { InvitationStatus } from '@/lib/types';

export default function AdminDashboardPage() {
  const { data: s, isPending, error, refetch } = useQuery({ queryKey: qk.adminStats, queryFn: adminApi.stats });
  return (
    <>
      <PageHeader title="Platform overview" description={s ? `Live statistics · generated ${formatDateTime(s.generatedAt)}` : 'Live statistics for the whole platform.'} />
      {error ? (
        <Card><ErrorState error={error} onRetry={refetch} /></Card>
      ) : isPending ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Users" value={s.users.total} icon={<Users className="size-4" />} to="/admin/users" hint={`+${s.users.newLast30Days} in the last 30 days`} />
            <StatCard label="Projects" value={s.projects.total} icon={<FolderKanban className="size-4" />} tone="info" to="/admin/projects" hint={`+${s.projects.newLast30Days} in the last 30 days`} />
            <StatCard label="Tasks" value={s.tasks.total} icon={<CheckSquare className="size-4" />} tone="ok" hint={`${pct(s.tasks.completionRate)} complete`} />
            <StatCard label="Overdue tasks" value={s.tasks.overdue} icon={<AlertTriangle className="size-4" />} tone={s.tasks.overdue ? 'danger' : 'ok'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader title="Users by role" />
              <div className="px-5 pb-5"><BarList items={ROLES.map((r) => ({ key: r, label: ROLE_LABEL[r], value: s.users.byRole[r] }))} /></div>
            </Card>
            <Card>
              <CardHeader title="Projects by status" description={`${s.projects.byVisibility.PUBLIC} public · ${s.projects.byVisibility.PRIVATE} private`} />
              <div className="px-5 pb-5"><BarList items={PROJECT_STATUSES.map((p) => ({ key: p, label: PROJECT_STATUS_LABEL[p], value: s.projects.byStatus[p] }))} /></div>
            </Card>
            <Card>
              <CardHeader title="Task completion" />
              <div className="flex flex-col items-center gap-5 px-5 pb-5">
                <ProgressRing value={s.tasks.completionRate} caption="done" size={120} />
                <StatusBar counts={s.tasks.byStatus} className="w-full" />
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Most common skills" description="Among user profiles" action={<Link to="/admin/skills" className="text-[13px] font-medium text-brand-300 hover:text-brand-200">Catalogue</Link>} />
              <div className="px-5 pb-5"><BarList items={s.skills.mostCommonAmongUsers.map((k) => ({ key: k.skillId, label: k.name, value: k.count }))} format={(n) => `${n} users`} /></div>
            </Card>
            <Card>
              <CardHeader title="Most required skills" description="Across projects" />
              <div className="px-5 pb-5"><BarList items={s.skills.mostRequiredByProjects.map((k) => ({ key: k.skillId, label: k.name, value: k.count }))} format={(n) => `${n} projects`} /></div>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Invitation acceptance" value={pct(s.invitations.acceptanceRate)} icon={<Mail className="size-4" />} tone="warn" hint={`${s.invitations.total} invitations · ${(Object.keys(s.invitations.byStatus) as InvitationStatus[]).map((k) => `${s.invitations.byStatus[k]} ${INVITATION_STATUS_LABEL[k].toLowerCase()}`).join(', ')}`} />
            <StatCard label="Messages" value={s.messages.total} icon={<MessageSquare className="size-4" />} tone="info" hint={`${s.messages.last30Days} in the last 30 days`} />
            <StatCard label="Files" value={s.attachments.total} icon={<Paperclip className="size-4" />} hint={formatBytes(s.attachments.totalSizeBytes)} />
            <StatCard label="Skills in catalogue" value={s.skills.total} icon={<Tags className="size-4" />} tone="ok" to="/admin/skills" />
          </div>
        </div>
      )}
    </>
  );
}
