import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Pencil, Search, Trash2 } from 'lucide-react';
import { projectsApi, type ProjectsQuery } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { Card, PageHeader, Pagination } from '@/components/ui/Layout';
import { Select } from '@/components/ui/Form';
import { IconButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { VisibilityBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/format';
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL } from '@/lib/labels';
import { useDebounced } from '@/lib/useDebounced';
import type { Project, ProjectStatus } from '@/lib/types';

export default function AdminProjectsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const q = useDebounced(search.trim());
  const query: ProjectsQuery = { page, limit: 20, search: q || undefined, status: status || undefined };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.projects({ admin: true, ...query }), queryFn: () => projectsApi.list(query), placeholderData: keepPreviousData });
  const refresh = (id?: number) => {
    qc.invalidateQueries({ queryKey: qk.projects() });
    qc.invalidateQueries({ queryKey: qk.adminStats });
    if (id) qc.invalidateQueries({ queryKey: ['project', id] });
  };

  const update = useMutation({
    mutationFn: ({ p, status }: { p: Project; status: ProjectStatus }) => projectsApi.update(p.id, { status }),
    onSuccess: (p) => {
      toast.success(`${p.title} is now ${PROJECT_STATUS_LABEL[p.status].toLowerCase()}`);
      refresh(p.id);
    },
    onError: (err) => toast.error('Could not update the project', errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (p: Project) => projectsApi.remove(p.id),
    onSuccess: (_, p) => {
      toast.success(`${p.title} was deleted`);
      setDeleting(null);
      refresh();
    },
    onError: (err) => toast.error('Could not delete the project', errorMessage(err)),
  });

  return (
    <>
      <PageHeader title="Projects" description="All projects on the platform, including private ones. Admins can act as leader on every project." />
      <div className="card mb-5 flex flex-wrap gap-2 p-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input type="search" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} placeholder="Title or description" aria-label="Search projects" className="field h-9 pl-9" />
        </div>
        <Select aria-label="Status" className="h-9 w-auto" value={status} onChange={(e) => (setStatus(e.target.value as ProjectStatus | ''), setPage(1))}>
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{PROJECT_STATUS_LABEL[s]}</option>)}
        </Select>
      </div>
      <Card className="relative overflow-x-auto">
        {isPending ? (
          <SkeletonRows className="p-4" rows={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.projects.length === 0 ? (
          <EmptyState icon={<FolderKanban className="size-5" />} title="No projects found" />
        ) : (
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-3">
                <th className="px-5 py-3 font-medium">Project</th>
                <th className="px-5 py-3 font-medium">Leader</th>
                <th className="px-5 py-3 font-medium">Members</th>
                <th className="px-5 py-3 font-medium">Created</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.projects.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3">
                    <Link to={`/projects/${p.id}`} className="font-medium hover:text-brand-200">{p.title}</Link>
                    <div className="mt-1 flex items-center gap-2 text-xs text-ink-3">
                      <VisibilityBadge visibility={p.visibility} />
                      {p.category}
                    </div>
                  </td>
                  <td className="px-5 py-3"><Link to={`/users/${p.leader.id}`} className="text-ink-2 hover:text-ink">{p.leader.name}</Link></td>
                  <td className="px-5 py-3 tabular-nums">{p.memberCount}</td>
                  <td className="px-5 py-3 text-ink-3">{formatDate(p.createdAt)}</td>
                  <td className="px-5 py-3">
                    <Select aria-label={`Status of ${p.title}`} className="h-8 w-36 text-[13px]" value={p.status} disabled={update.isPending && update.variables?.p.id === p.id} onChange={(e) => update.mutate({ p, status: e.target.value as ProjectStatus })}>
                      {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{PROJECT_STATUS_LABEL[s]}</option>)}
                    </Select>
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <Link to={`/projects/${p.id}/edit`} className="inline-grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-white/[0.06] hover:text-ink" aria-label={`Edit ${p.title}`}>
                      <Pencil className="size-4" />
                    </Link>
                    <IconButton size="sm" label={`Delete ${p.title}`} onClick={() => setDeleting(p)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Pagination pagination={data?.pagination} onPage={setPage} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        danger
        title={`Delete “${deleting?.title}”?`}
        description="Its members, invitations, tasks, messages and files are deleted. This cannot be undone."
        confirmLabel="Delete project"
      />
    </>
  );
}
