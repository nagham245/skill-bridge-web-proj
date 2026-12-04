import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, ClipboardList, Crown, Mail, Plus, Users } from 'lucide-react';
import { analyticsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { useUser } from '@/context/AuthContext';
import { Card, PageHeader, StatCard } from '@/components/ui/Layout';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { ProjectStatusBadge } from '@/components/ui/Badge';
import { StatusBar, StatusLegend } from '@/components/charts/Charts';
import { cn } from '@/components/ui/cn';
import { pct } from '@/lib/format';

export default function LeaderDashboardPage() {
  const user = useUser();
  const canCreate = user.role === 'LEADER' || user.role === 'ADMIN';
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.ledProjects, queryFn: analyticsApi.ledProjects });
  const totals = data?.projects.reduce(
    (acc, p) => ({ TODO: acc.TODO + p.tasks.byStatus.TODO, IN_PROGRESS: acc.IN_PROGRESS + p.tasks.byStatus.IN_PROGRESS, DONE: acc.DONE + p.tasks.byStatus.DONE }),
    { TODO: 0, IN_PROGRESS: 0, DONE: 0 }
  );

  return (
    <>
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-300"><Crown className="size-3.5" /> Leading</span>}
        title="Leader dashboard"
        description="Progress of every project you lead."
        actions={canCreate && <ButtonLink to="/projects/new" icon={<Plus className="size-4" />}>New project</ButtonLink>}
      />
      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : data.projects.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Crown className="size-5" />}
            title="You are not leading a project"
            description={canCreate ? 'Create a project to start building a team.' : 'Leadership can be transferred to you by a project leader. Admins can grant the Leader role so you can create projects.'}
            action={canCreate && <ButtonLink to="/projects/new">Create a project</ButtonLink>}
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Projects led" value={data.summary.projects} icon={<Crown className="size-4" />} />
            <StatCard label="Tasks" value={data.summary.tasks} icon={<ClipboardList className="size-4" />} tone="info" />
            <StatCard label="Overdue tasks" value={data.summary.overdueTasks} icon={<AlertTriangle className="size-4" />} tone={data.summary.overdueTasks ? 'danger' : 'ok'} />
            <StatCard label="Completion" value={pct(data.summary.completionRate)} icon={<BarChart3 className="size-4" />} tone="ok" hint="Across all projects you lead" />
          </div>
          {totals && data.summary.tasks > 0 && (
            <Card className="mt-6 p-5">
              <h2 className="mb-3 text-[15px] font-semibold">All tasks by status</h2>
              <StatusBar counts={totals} height={12} />
            </Card>
          )}
          <Card className="relative mt-6 overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="px-5 py-3 font-medium">Project</th>
                  <th className="px-5 py-3 font-medium">Team</th>
                  <th className="px-5 py-3 font-medium">Invites</th>
                  <th className="w-[28%] px-5 py-3 font-medium">Tasks</th>
                  <th className="px-5 py-3 font-medium">Overdue</th>
                  <th className="px-5 py-3 text-right font-medium">Done</th>
                  <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.projects.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <Link to={`/projects/${p.id}`} className="font-medium hover:text-brand-200">{p.title}</Link>
                      <div className="mt-1"><ProjectStatusBadge status={p.status} /></div>
                    </td>
                    <td className="px-5 py-3.5"><span className="flex items-center gap-1.5 tabular-nums"><Users className="size-3.5 text-ink-3" />{p.memberCount}</span></td>
                    <td className="px-5 py-3.5"><span className="flex items-center gap-1.5 tabular-nums"><Mail className="size-3.5 text-ink-3" />{p.pendingInvitations}</span></td>
                    <td className="px-5 py-3.5">{p.tasks.total ? <><StatusBar counts={p.tasks.byStatus} height={6} showLegend={false} /><p className="mt-1 text-xs text-ink-3">{p.tasks.total} tasks</p></> : <span className="text-xs text-ink-3">No tasks</span>}</td>
                    <td className={cn('px-5 py-3.5 tabular-nums', p.tasks.overdue && 'text-danger')}>{p.tasks.overdue}</td>
                    <td className="px-5 py-3.5 text-right font-medium tabular-nums">{pct(p.tasks.completionRate)}</td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <Link to={`/projects/${p.id}/tasks`} className="mr-3 text-[13px] text-brand-300 hover:text-brand-200">Tasks</Link>
                      <Link to={`/projects/${p.id}/team`} className="mr-3 text-[13px] text-brand-300 hover:text-brand-200">Team</Link>
                      <Link to={`/projects/${p.id}/analytics`} className="text-[13px] text-brand-300 hover:text-brand-200">Analytics</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {totals && <div className="border-t border-line px-5 py-3"><StatusLegend counts={totals} /></div>}
          </Card>
        </>
      )}
    </>
  );
}
