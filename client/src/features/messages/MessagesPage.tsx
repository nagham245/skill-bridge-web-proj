import { NavLink, useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, FolderKanban, MessagesSquare } from 'lucide-react';
import { projectsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { PageHeader } from '@/components/ui/Layout';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { cn } from '@/components/ui/cn';
import { ChatPanel } from './ChatPanel';
import { useEffect } from 'react';

export default function MessagesPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const selected = projectId ? Number(projectId) : undefined;
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.projects({ mine: 'true', limit: 50 }), queryFn: () => projectsApi.list({ mine: 'true', limit: 50 }) });
  const projects = data?.projects ?? [];
  const current = projects.find((p) => p.id === selected);

  // On wide screens open the first conversation automatically.
  useEffect(() => {
    if (!selected && projects.length && window.matchMedia('(min-width: 1024px)').matches) navigate(`/messages/${projects[0].id}`, { replace: true });
  }, [selected, projects, navigate]);

  return (
    <>
      <PageHeader title="Messages" description="Each project has a team chat. Pick a project to open its conversation." />
      {isPending ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <div className="card">
          <ErrorState error={error} onRetry={refetch} />
        </div>
      ) : projects.length === 0 ? (
        <div className="card">
          <EmptyState icon={<MessagesSquare className="size-5" />} title="No conversations yet" description="Join a project to chat with its team." action={<ButtonLink to="/projects">Explore projects</ButtonLink>} />
        </div>
      ) : (
        <div className="grid h-[calc(100dvh-13rem)] min-h-[440px] gap-4 lg:grid-cols-[300px_1fr]">
          <nav aria-label="Conversations" className={cn('card overflow-y-auto p-1.5', selected && 'hidden lg:block')}>
            {projects.map((p) => (
              <NavLink
                key={p.id}
                to={`/messages/${p.id}`}
                className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors', isActive ? 'bg-brand-500/14' : 'hover:bg-white/[0.04]')}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500/12 text-brand-300">
                  <FolderKanban className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{p.title}</span>
                  <span className="block truncate text-xs text-ink-3">{p.memberCount} members</span>
                </span>
              </NavLink>
            ))}
          </nav>
          {selected ? (
            current || !data ? (
              <div className="flex min-h-0 flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <NavLink to="/messages" className="text-sm text-ink-3 hover:text-ink lg:hidden">
                    ← All conversations
                  </NavLink>
                  <h2 className="truncate text-[15px] font-semibold max-lg:hidden">{current?.title}</h2>
                  <NavLink to={`/projects/${selected}`} className="inline-flex shrink-0 items-center gap-1.5 text-[13px] text-brand-300 hover:text-brand-200">
                    Open project <ExternalLink className="size-3.5" />
                  </NavLink>
                </div>
                <ChatPanel key={selected} projectId={selected} className="min-h-0 flex-1" />
              </div>
            ) : (
              <div className="card">
                <ErrorState error={new Error('You are not a member of this project.')} title="Conversation unavailable" />
              </div>
            )
          ) : (
            <div className="card hidden place-items-center lg:grid">
              <EmptyState icon={<MessagesSquare className="size-5" />} title="Select a conversation" />
            </div>
          )}
        </div>
      )}
    </>
  );
}
