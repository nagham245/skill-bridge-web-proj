import { useState } from 'react';
import { Link, Outlet, useNavigate, useOutletContext, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, LogOut, Pencil, Crown } from 'lucide-react';
import { projectsApi, teamApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { useUser } from '@/context/AuthContext';
import { useProjectRoom } from '@/context/SocketContext';
import { ButtonLink, Button } from '@/components/ui/Button';
import { ErrorState, PageLoader } from '@/components/ui/Feedback';
import { ProjectStatusBadge, VisibilityBadge, Badge } from '@/components/ui/Badge';
import { AvatarStack } from '@/components/ui/Avatar';
import { TabNav } from '@/components/ui/Layout';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import type { ProjectDetail, SessionUser } from '@/lib/types';

export interface ProjectContext {
  project: ProjectDetail;
  /** Leader of this project or an admin (from viewer.canManage). */
  canManage: boolean;
  /** May use member-only endpoints: a project member or an admin. */
  hasAccess: boolean;
  isMember: boolean;
  user: SessionUser;
}
export const useProject = () => useOutletContext<ProjectContext>();

export default function ProjectLayout() {
  const { id } = useParams();
  const projectId = Number(id);
  const user = useUser();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const { data: project, isPending, error, refetch } = useQuery({ queryKey: qk.project(projectId), queryFn: () => projectsApi.get(projectId), enabled: Number.isInteger(projectId) && projectId > 0 });

  const isMember = !!project?.viewer.projectRole;
  const hasAccess = isMember || user.role === 'ADMIN';
  useProjectRoom(project?.id, hasAccess);

  const leave = useMutation({
    mutationFn: () => teamApi.remove(projectId, user.id),
    onSuccess: () => {
      toast.success('You left the project');
      qc.invalidateQueries({ queryKey: qk.projects() });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      qc.invalidateQueries({ queryKey: qk.myTasks() });
      qc.removeQueries({ queryKey: ['project', projectId] });
      navigate('/projects/mine');
    },
    onError: (err) => toast.error('Could not leave the project', errorMessage(err)),
  });

  if (!Number.isInteger(projectId) || projectId <= 0) return <ErrorState error={new Error('This project link is not valid.')} title="Not found" />;
  if (isPending) return <PageLoader label="Loading project" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const canManage = project.viewer.canManage;
  const base = `/projects/${project.id}`;
  const tabs = [{ to: base, label: 'Overview', end: true }];
  if (hasAccess) {
    tabs.push(
      { to: `${base}/tasks`, label: 'Tasks', end: false },
      { to: `${base}/team`, label: 'Team', end: false },
      { to: `${base}/messages`, label: 'Messages', end: false },
      { to: `${base}/files`, label: 'Files', end: false },
      { to: `${base}/analytics`, label: 'Analytics', end: false }
    );
  }

  return (
    <>
      <Link to="/projects/mine" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
        <ArrowLeft className="size-4" /> Projects
      </Link>
      <header className="mb-5 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <ProjectStatusBadge status={project.status} />
            <VisibilityBadge visibility={project.visibility} />
            {project.category && <Badge>{project.category}</Badge>}
            {project.viewer.projectRole === 'LEADER' && (
              <Badge tone="brand" icon={<Crown className="size-3" />}>
                You lead this project
              </Badge>
            )}
            {project.viewer.projectRole === 'MEMBER' && <Badge tone="ok">Member</Badge>}
            {!isMember && user.role === 'ADMIN' && <Badge tone="danger">Admin access</Badge>}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{project.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-3">
            <span>
              Led by{' '}
              <Link to={project.leader.id === user.id ? '/profile' : `/users/${project.leader.id}`} className="text-ink-2 hover:text-ink">
                {project.leader.name}
              </Link>
            </span>
            <span aria-hidden>·</span>
            <span className="flex items-center gap-2">
              <AvatarStack users={project.members.map((m) => m.user)} />
              {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {canManage && (
            <ButtonLink to={`${base}/edit`} variant="secondary" icon={<Pencil className="size-4" />}>
              Edit project
            </ButtonLink>
          )}
          {project.viewer.projectRole === 'MEMBER' && (
            <Button variant="ghost" icon={<LogOut className="size-4" />} onClick={() => setConfirmLeave(true)}>
              Leave
            </Button>
          )}
        </div>
      </header>
      <TabNav tabs={tabs} className="mb-6" />
      <Outlet context={{ project, canManage, hasAccess, isMember, user } satisfies ProjectContext} />

      <ConfirmDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={() => leave.mutate()}
        loading={leave.isPending}
        danger
        title="Leave this project?"
        description="Your tasks in this project become unassigned. To come back, ask to join again or accept a new invitation."
        confirmLabel="Leave project"
      />
    </>
  );
}

/** Wraps member-only tabs so outsiders who open a deep link get a clear message. */
export function MembersOnly({ children }: { children: React.ReactNode }) {
  const { hasAccess } = useProject();
  if (!hasAccess) return <ErrorState error={new Error('Only members of this project can see this section.')} title="Members only" />;
  return <>{children}</>;
}
