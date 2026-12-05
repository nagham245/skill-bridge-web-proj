import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Activity, Puzzle, Sparkles, UserPlus, Users } from 'lucide-react';
import { notificationsApi, usersApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { Card, CardHeader } from '@/components/ui/Layout';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { SkillChip } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/components/ui/cn';
import { timeAgo } from '@/lib/format';
import { MatchPill } from '@/features/projects/ProjectCard';
import { JoinRequestButton } from '@/features/joinRequests/JoinRequestButton';
import { NOTIFICATION_ICON, NOTIFICATION_TONE } from '@/features/notifications/shared';

export const useRecommendations = () => useQuery({ queryKey: qk.recommendations, queryFn: usersApi.recommendations, staleTime: 60_000 });

/** Public projects that match the member's skills, best match first. */
export function RecommendedProjects() {
  const { data, isPending, error, refetch } = useRecommendations();

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Sparkles className="size-4 text-violet-400" /> Recommended for you
          </span>
        }
        description="Open projects that need skills you have."
        action={<Link to="/projects" className="text-[13px] font-medium text-brand-300 hover:text-brand-200">Explore all</Link>}
      />
      <div className="px-5 pb-5">
        {isPending ? (
          <SkeletonRows rows={2} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.needsSkills ? (
          <EmptyState icon={<Sparkles className="size-5" />} title="Add your skills to get recommendations" action={<ButtonLink to="/profile/edit" size="sm">Add skills</ButtonLink>} />
        ) : data.projects.length === 0 ? (
          <EmptyState icon={<Sparkles className="size-5" />} title="No matching open projects right now" description="New projects show up here as they are created." />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.projects.slice(0, 6).map((p, i) => {
              const matched = new Set(p.match.matched);
              return (
                <li key={p.id} className="flex animate-fade-up flex-col rounded-xl border border-line bg-surface-2/40 p-4 transition-colors hover:border-line-strong" style={{ animationDelay: `${i * 50}ms` }}>
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/projects/${p.id}`} className="min-w-0 text-sm font-semibold hover:text-brand-200">
                      <span className="line-clamp-1">{p.title}</span>
                    </Link>
                    <MatchPill score={p.match.score} explanation={p.match.explanation} className="shrink-0" />
                  </div>
                  <p className="mt-0.5 text-xs text-ink-3">
                    {p.leader.name} · {p.memberCount} {p.memberCount === 1 ? 'member' : 'members'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.skills.slice(0, 4).map((s) => (
                      <SkillChip key={s.skill.id} name={s.skill.name} highlight={matched.has(s.skill.name) ? 'matched' : 'missing'} />
                    ))}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                    <Link to={`/projects/${p.id}`} className="text-[13px] text-ink-3 hover:text-ink">
                      Details
                    </Link>
                    <JoinRequestButton projectId={p.id} projectTitle={p.title} status={p.joinRequestStatus} size="sm" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

/** For leaders: required skills nobody on the team covers yet, and people who have them. */
export function TeamGaps({ className }: { className?: string }) {
  const { data, isPending, error, refetch } = useRecommendations();
  const entries = data?.leader ?? [];

  return (
    <Card className={className}>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Puzzle className="size-4 text-violet-400" /> Team gaps
          </span>
        }
        description="Missing skills in projects you lead, and who could fill them."
      />
      <div className="px-5 pb-5">
        {isPending ? (
          <SkeletonRows rows={2} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : entries.length === 0 ? (
          <EmptyState icon={<Puzzle className="size-5" />} title="No active projects to check" />
        ) : (
          <ul className="space-y-4">
            {entries.slice(0, 4).map((e) => (
              <li key={e.project.id} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link to={`/projects/${e.project.id}`} className="text-sm font-semibold hover:text-brand-200">
                    {e.project.title}
                  </Link>
                  <div className="flex items-center gap-3 text-xs">
                    {e.pendingJoinRequests > 0 && (
                      <Link to={`/projects/${e.project.id}/team`} className="inline-flex items-center gap-1 font-medium text-violet-300 hover:underline">
                        <UserPlus className="size-3.5" /> {e.pendingJoinRequests} {e.pendingJoinRequests === 1 ? 'request' : 'requests'}
                      </Link>
                    )}
                    <span className={cn('tabular-nums', e.missingSkills.length ? 'text-warn-soft' : 'text-ok-soft')}>
                      {e.requiredCount - e.missingSkills.length}/{e.requiredCount} skills covered
                    </span>
                  </div>
                </div>
                {e.missingSkills.length === 0 ? (
                  <p className="mt-2 text-[13px] text-ink-3">{e.requiredCount ? 'Every required skill is covered.' : 'No required skills set.'}</p>
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {e.missingSkills.map((s) => (
                        <SkillChip key={s.id} name={s.name} highlight="missing" />
                      ))}
                    </div>
                    {e.people.length > 0 ? (
                      <ul className="mt-3 space-y-1">
                        {e.people.map((u) => (
                          <li key={u.id}>
                            <Link to={`/users/${u.id}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
                              <Avatar id={u.id} name={u.name} size="xs" />
                              <span className="min-w-0 flex-1 truncate text-[13px]">{u.name}</span>
                              <span className="truncate text-xs text-ok-soft">has {u.covers.join(', ')}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-[13px] text-ink-3">Nobody with these skills yet.</p>
                    )}
                    <div className="mt-3">
                      <ButtonLink to={`/projects/${e.project.id}/team?invite=1`} size="sm" variant="secondary" icon={<Users className="size-3.5" />}>
                        Find people
                      </ButtonLink>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

/** Latest notifications as a simple activity feed. */
export function RecentActivity({ className }: { className?: string }) {
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.notifications({ limit: 6 }), queryFn: () => notificationsApi.list({ limit: 6 }) });
  return (
    <Card className={className}>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Activity className="size-4 text-brand-300" /> Recent activity
          </span>
        }
        action={<Link to="/notifications" className="text-[13px] font-medium text-brand-300 hover:text-brand-200">View all</Link>}
      />
      <div className="px-2 pb-2">
        {isPending ? (
          <SkeletonRows className="px-3 pb-3" rows={3} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.notifications.length === 0 ? (
          <EmptyState icon={<Activity className="size-5" />} title="No activity yet" />
        ) : (
          <ul>
            {data.notifications.map((n) => {
              const Icon = NOTIFICATION_ICON[n.type];
              return (
                <li key={n.id}>
                  <Link to={n.link || '/notifications'} className="flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-white/[0.03]">
                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', NOTIFICATION_TONE[n.type])}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-[13px] leading-snug', n.isRead ? 'text-ink-2' : 'font-medium text-ink')}>{n.message}</span>
                      <span className="text-[11px] text-ink-3">{timeAgo(n.createdAt)}</span>
                    </span>
                    {!n.isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-400" aria-label="Unread" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
