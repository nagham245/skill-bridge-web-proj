import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AlertTriangle, CheckCircle2, CircleDashed, ClipboardList, MessageSquare, Paperclip, UserX, CalendarClock } from 'lucide-react';
import { projectsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { Card, CardHeader, ProgressBar, StatCard } from '@/components/ui/Layout';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Badge } from '@/components/ui/Badge';
import { BarList, ProgressRing, StatusBar, StatusLegend } from '@/components/charts/Charts';
import { cn } from '@/components/ui/cn';
import { INVITATION_STATUS_LABEL, PROFICIENCY_LABEL, TASK_PRIORITIES, TASK_PRIORITY_LABEL } from '@/lib/labels';
import { pct } from '@/lib/format';
import type { InvitationStatus } from '@/lib/types';
import { useProject } from './ProjectLayout';

export default function AnalyticsTab() {
  const { project } = useProject();
  const { data: a, isPending, error, refetch } = useQuery({ queryKey: qk.analytics(project.id), queryFn: () => projectsApi.analytics(project.id) });

  if (isPending)
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className={cn('rounded-xl', i < 4 ? 'h-28' : 'h-64 sm:col-span-2')} />
        ))}
      </div>
    );
  if (error) return <Card><ErrorState error={error} onRetry={refetch} /></Card>;

  const t = a.tasks;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Tasks" value={t.total} icon={<ClipboardList className="size-4" />} hint={`${t.byStatus.DONE} done`} />
        <StatCard label="Overdue" value={t.overdue} icon={<AlertTriangle className="size-4" />} tone={t.overdue ? 'danger' : 'ok'} hint="Not done, past deadline" />
        <StatCard label="Due in 7 days" value={t.dueNext7Days} icon={<CalendarClock className="size-4" />} tone="warn" />
        <StatCard label="Unassigned" value={t.unassigned} icon={<UserX className="size-4" />} tone="info" hint="Tasks without an owner" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title="Project progress" description="Share of tasks by status" />
          <div className="flex flex-col items-center gap-8 px-5 pb-6 sm:flex-row">
            <ProgressRing value={t.completionRate} caption="complete" size={148} />
            <div className="w-full flex-1">
              {t.total === 0 ? <p className="text-sm text-ink-3">No tasks yet.</p> : <StatusBar counts={t.byStatus} height={12} />}
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Tasks by priority" />
          <div className="px-5 pb-5">
            <BarList items={TASK_PRIORITIES.map((p) => ({ key: p, label: TASK_PRIORITY_LABEL[p], value: t.byPriority[p] }))} emptyText="No tasks yet" />
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader
            title="Skill coverage"
            description="Required skills that at least one member has at the required level or higher"
            action={<Badge tone={a.skills.coverageRate >= 75 ? 'ok' : a.skills.coverageRate >= 40 ? 'warn' : 'danger'}>{pct(a.skills.coverageRate)} covered</Badge>}
          />
          <div className="px-5 pb-5">
            {a.skills.required === 0 ? (
              <p className="text-sm text-ink-3">This project lists no required skills.</p>
            ) : (
              <>
                <ProgressBar value={a.skills.coverageRate} label="Skill coverage" tone={a.skills.coverageRate === 100 ? 'ok' : 'brand'} />
                <p className="mt-2 text-xs text-ink-3">
                  {a.skills.covered} of {a.skills.required} skills covered
                </p>
                <ul className="mt-4 divide-y divide-line">
                  {a.skills.details.map((s) => (
                    <li key={s.skillId} className="flex items-center gap-3 py-2.5 text-sm">
                      {s.covered ? <CheckCircle2 className="size-4 shrink-0 text-ok" aria-label="Covered" /> : <CircleDashed className="size-4 shrink-0 text-danger" aria-label="Not covered" />}
                      <span className="flex-1">
                        {s.name} <span className="text-xs text-ink-3">· {PROFICIENCY_LABEL[s.requiredLevel]}</span>
                      </span>
                      <span className="truncate text-right text-xs text-ink-3">{s.coveredBy.length ? s.coveredBy.map((u) => u.name).join(', ') : 'Nobody yet'}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Activity" />
            <dl className="grid grid-cols-3 gap-3 px-5 pb-5 text-center">
              {[
                { icon: MessageSquare, label: 'Messages', value: a.activity.messages },
                { icon: MessageSquare, label: 'Last 7 days', value: a.activity.messagesLast7Days },
                { icon: Paperclip, label: 'Files', value: a.activity.attachments },
              ].map((x) => (
                <div key={x.label} className="rounded-lg border border-line p-3">
                  <dd className="text-xl font-semibold tabular-nums">{x.value}</dd>
                  <dt className="mt-1 text-xs text-ink-3">{x.label}</dt>
                </div>
              ))}
            </dl>
          </Card>
          {a.invitations && (
            <Card>
              <CardHeader title="Invitations" action={<Link to={`/projects/${project.id}/team`} className="text-[13px] font-medium text-brand-300 hover:text-brand-200">Manage</Link>} />
              <dl className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-4">
                {(Object.keys(a.invitations) as InvitationStatus[]).map((s) => (
                  <div key={s} className="rounded-lg border border-line p-3">
                    <dd className="text-lg font-semibold tabular-nums">{a.invitations![s]}</dd>
                    <dt className="mt-0.5 text-xs text-ink-3">{INVITATION_STATUS_LABEL[s]}</dt>
                  </div>
                ))}
              </dl>
            </Card>
          )}
        </div>
      </div>

      {a.team.performance ? (
        <Card className="relative overflow-x-auto">
          <CardHeader title="Team performance" description="Tasks assigned to each member. Visible to the leader and admins." />
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-y border-line text-left text-xs text-ink-3">
                <th className="px-5 py-2.5 font-medium">Member</th>
                <th className="px-5 py-2.5 font-medium">Assigned</th>
                <th className="w-[34%] px-5 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 font-medium">Overdue</th>
                <th className="px-5 py-2.5 text-right font-medium">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {a.team.performance.map((m) => (
                <tr key={m.userId}>
                  <td className="px-5 py-3">
                    <Link to={`/users/${m.userId}`} className="font-medium hover:text-brand-200">
                      {m.name}
                    </Link>
                    {m.projectRole === 'LEADER' && <span className="ml-2 text-xs text-brand-300">Leader</span>}
                  </td>
                  <td className="px-5 py-3 tabular-nums">{m.assigned}</td>
                  <td className="px-5 py-3">{m.assigned ? <StatusBar counts={m.byStatus} height={6} showLegend={false} /> : <span className="text-xs text-ink-3">No tasks</span>}</td>
                  <td className={cn('px-5 py-3 tabular-nums', m.overdue && 'text-danger')}>{m.overdue}</td>
                  <td className="px-5 py-3 text-right font-medium tabular-nums">{pct(m.completionRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-line px-5 py-3">
            <StatusLegend counts={t.byStatus} />
          </div>
        </Card>
      ) : (
        <p className="text-[13px] text-ink-3">The team has {a.team.memberCount} members. Per-member performance is visible to the project leader.</p>
      )}
    </div>
  );
}
