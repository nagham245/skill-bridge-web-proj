import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AlarmClock, ArrowRight, Bell, CheckSquare, Crown, FolderKanban, Mail, ShieldCheck, Compass } from 'lucide-react';
import { analyticsApi, projectsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { useUser } from '@/context/AuthContext';
import { Card, CardHeader, PageHeader, StatCard } from '@/components/ui/Layout';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton, SkeletonRows, Callout } from '@/components/ui/Feedback';
import { PriorityBadge, ProjectStatusBadge, TaskStatusBadge } from '@/components/ui/Badge';
import { ProgressRing, StatusBar } from '@/components/charts/Charts';
import { cn } from '@/components/ui/cn';
import { deadlineInfo, pct } from '@/lib/format';

const toneText = { muted: 'text-ink-3', ok: 'text-ink-2', warn: 'text-warn', danger: 'text-danger' };

export default function DashboardPage() {
  const user = useUser();
  const dash = useQuery({ queryKey: qk.dashboard, queryFn: analyticsApi.me });
  const mine = useQuery({ queryKey: qk.projects({ mine: 'true', limit: 5 }), queryFn: () => projectsApi.list({ mine: 'true', limit: 5 }) });
  const d = dash.data;
  const open = d ? d.tasks.total - d.tasks.byStatus.DONE : 0;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.name.split(' ')[0]}`}
        description="Here is what is happening across your projects and tasks."
        actions={
          <>
            <ButtonLink to="/projects" variant="secondary" icon={<Compass className="size-4" />}>
              Explore projects
            </ButtonLink>
            {(user.role === 'LEADER' || user.role === 'ADMIN') && <ButtonLink to="/projects/new">New project</ButtonLink>}
          </>
        }
      />

      {user.role === 'ADMIN' && (
        <Callout tone="info" className="mb-6" title="You are signed in as an admin" action={<ButtonLink to="/admin" size="sm" variant="secondary" icon={<ShieldCheck className="size-3.5" />}>Platform overview</ButtonLink>}>
          Platform statistics, user management and the skill catalogue are in the Admin section.
        </Callout>
      )}

      {dash.error ? (
        <Card>
          <ErrorState error={dash.error} onRetry={dash.refetch} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {!d ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px] rounded-xl" />)
          ) : (
            <>
              <StatCard
                label="Open tasks"
                value={open}
                icon={<CheckSquare className="size-4" />}
                to="/tasks"
                hint={d.tasks.overdue ? <span className="text-danger">{d.tasks.overdue} overdue</span> : `${d.tasks.dueNext7Days} due this week`}
              />
              <StatCard label="My projects" value={d.projects.memberOf} icon={<FolderKanban className="size-4" />} tone="info" to="/projects/mine" hint={d.projects.leading ? `Leading ${d.projects.leading}` : 'Member'} />
              <StatCard label="Pending invitations" value={d.pendingInvitations} icon={<Mail className="size-4" />} tone="warn" to="/invitations" hint={d.pendingInvitations ? 'Waiting for your answer' : 'Nothing to answer'} />
              <StatCard label="Unread notifications" value={d.unreadNotifications} icon={<Bell className="size-4" />} tone="ok" to="/notifications" hint="Live updates" />
            </>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Upcoming deadlines" description="Your unfinished tasks with the nearest due dates" action={<Link to="/tasks" className="text-[13px] font-medium text-brand-300 hover:text-brand-200">View all</Link>} />
          <div className="px-2 pb-2">
            {!d ? (
              <SkeletonRows className="px-3 pb-3" />
            ) : d.upcomingTasks.length === 0 ? (
              <EmptyState icon={<AlarmClock className="size-5" />} title="No upcoming deadlines" description="Tasks assigned to you with a due date will appear here." />
            ) : (
              <ul>
                {d.upcomingTasks.map((t) => {
                  const due = deadlineInfo(t.deadline);
                  return (
                    <li key={t.id}>
                      <Link to={`/projects/${t.project.id}/tasks/${t.id}`} className="flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-white/[0.03]">
                        <span className={cn('size-2 shrink-0 rounded-full', due.tone === 'danger' ? 'bg-danger' : due.tone === 'warn' ? 'bg-warn' : 'bg-brand-400')} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{t.title}</p>
                          <p className="truncate text-xs text-ink-3">{t.project.title}</p>
                        </div>
                        <div className="hidden gap-1.5 sm:flex">
                          <TaskStatusBadge status={t.status} />
                          <PriorityBadge priority={t.priority} />
                        </div>
                        <span className={cn('w-28 shrink-0 text-right text-xs', toneText[due.tone])}>{due.text}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="My task progress" description="Tasks assigned to you across all projects" />
          <div className="px-5 pb-5">
            {!d ? (
              <Skeleton className="h-40" />
            ) : d.tasks.total === 0 ? (
              <EmptyState icon={<CheckSquare className="size-5" />} title="No tasks assigned yet" description="When a leader assigns you a task, your progress shows here." />
            ) : (
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <ProgressRing value={d.tasks.completionRate} caption="completed" />
                <div className="w-full flex-1 space-y-4">
                  <StatusBar counts={d.tasks.byStatus} />
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg border border-line p-3">
                      <dt className="text-xs text-ink-3">Overdue</dt>
                      <dd className={cn('mt-1 font-semibold tabular-nums', d.tasks.overdue && 'text-danger')}>{d.tasks.overdue}</dd>
                    </div>
                    <div className="rounded-lg border border-line p-3">
                      <dt className="text-xs text-ink-3">Due in 7 days</dt>
                      <dd className="mt-1 font-semibold tabular-nums">{d.tasks.dueNext7Days}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Your projects" action={<Link to="/projects/mine" className="text-[13px] font-medium text-brand-300 hover:text-brand-200">View all</Link>} />
          <div className="px-2 pb-2">
            {mine.isPending ? (
              <SkeletonRows className="px-3 pb-3" rows={3} />
            ) : mine.error ? (
              <ErrorState error={mine.error} onRetry={mine.refetch} />
            ) : mine.data.projects.length === 0 ? (
              <EmptyState
                icon={<FolderKanban className="size-5" />}
                title="You are not on a project yet"
                description="Explore projects that match your skills. Leaders invite members to join."
                action={<ButtonLink to="/projects" size="sm">Explore projects</ButtonLink>}
              />
            ) : (
              <ul>
                {mine.data.projects.map((p) => (
                  <li key={p.id}>
                    <Link to={`/projects/${p.id}`} className="flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-white/[0.03]">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500/12 text-brand-300">
                        <FolderKanban className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.title}</p>
                        <p className="truncate text-xs text-ink-3">
                          {p.leader.id === user.id ? 'You lead this project' : `Led by ${p.leader.name}`} · {p.memberCount} members
                        </p>
                      </div>
                      <ProjectStatusBadge status={p.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
        {d && d.projects.leading > 0 ? <LeadingSummary /> : <GetStarted />}
      </div>
    </>
  );
}

function LeadingSummary() {
  const { data, error, refetch } = useQuery({ queryKey: qk.ledProjects, queryFn: analyticsApi.ledProjects });
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Crown className="size-4 text-brand-300" /> Projects you lead
          </span>
        }
        action={<Link to="/leader" className="text-[13px] font-medium text-brand-300 hover:text-brand-200">Leader dashboard</Link>}
      />
      <div className="px-5 pb-5">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data ? (
          <Skeleton className="h-32" />
        ) : (
          <ul className="space-y-4">
            {data.projects.slice(0, 4).map((p) => (
              <li key={p.id}>
                <Link to={`/projects/${p.id}/analytics`} className="block">
                  <div className="mb-1.5 flex justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{p.title}</span>
                    <span className="text-ink-3 tabular-nums">{pct(p.tasks.completionRate)}</span>
                  </div>
                  <StatusBar counts={p.tasks.byStatus} height={6} showLegend={false} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function GetStarted() {
  const steps = [
    { to: '/profile/edit', title: 'Add your skills', text: 'Your match score on every project depends on them.' },
    { to: '/projects', title: 'Explore projects', text: 'See which projects need what you know.' },
    { to: '/people', title: 'Meet people', text: 'Find others by skill, availability and interests.' },
  ];
  return (
    <Card>
      <CardHeader title="Get the most out of SkillBridge" />
      <ul className="space-y-1 px-2 pb-3">
        {steps.map((s) => (
          <li key={s.to}>
            <Link to={s.to} className="group flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-white/[0.03]">
              <div className="flex-1">
                <p className="text-sm font-medium">{s.title}</p>
                <p className="text-xs text-ink-3">{s.text}</p>
              </div>
              <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-300" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
