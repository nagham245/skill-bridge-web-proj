import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Compass, FolderKanban, Plus, Search, X } from 'lucide-react';
import { projectsApi, type ProjectsQuery } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { useUser } from '@/context/AuthContext';
import { PageHeader, Pagination } from '@/components/ui/Layout';
import { ButtonLink, Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Form';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { SkillPicker } from '@/components/SkillPicker';
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL } from '@/lib/labels';
import { useDebounced } from '@/lib/useDebounced';
import type { ProjectStatus } from '@/lib/types';
import { ProjectCard } from './ProjectCard';

export default function ProjectsListPage({ mine = false }: { mine?: boolean }) {
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const debounced = useDebounced(search.trim());
  const status = (params.get('status') as ProjectStatus) || undefined;
  const category = params.get('category') ?? '';
  const skills = (params.get('skills') ?? '').split(',').filter(Boolean).map(Number);
  const page = Number(params.get('page') ?? 1);

  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  // keep the URL in sync with the debounced search box (and pick up the top-bar search)
  useEffect(() => {
    if ((params.get('search') ?? '') !== debounced) set({ search: debounced || undefined });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setSearch(params.get('search') ?? '');
  }, [params.get('search')]); // eslint-disable-line react-hooks/exhaustive-deps

  const query: ProjectsQuery = {
    page,
    limit: 12,
    search: debounced || undefined,
    status,
    category: category || undefined,
    skills: skills.length ? skills.join(',') : undefined,
    mine: mine ? 'true' : undefined,
  };
  const { data, isPending, error, refetch, isFetching } = useQuery({ queryKey: qk.projects(query), queryFn: () => projectsApi.list(query), placeholderData: keepPreviousData });
  const filtered = !!(debounced || status || category || skills.length);
  const canCreate = user.role === 'LEADER' || user.role === 'ADMIN';

  return (
    <>
      <PageHeader
        title={mine ? 'My projects' : 'Explore projects'}
        description={mine ? 'Projects you lead or belong to.' : 'Find projects that need your skills. Your match score shows how many required skills you already have.'}
        actions={canCreate && <ButtonLink to="/projects/new" icon={<Plus className="size-4" />}>New project</ButtonLink>}
      />

      <div className="card mb-6 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or description" aria-label="Search projects" className="field h-9.5 pl-9" />
        </div>
        <Select aria-label="Status" value={status ?? ''} onChange={(e) => set({ status: e.target.value || undefined })}>
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PROJECT_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
        <input className="field h-9.5" placeholder="Category (exact)" aria-label="Category" defaultValue={category} onKeyDown={(e) => e.key === 'Enter' && set({ category: e.currentTarget.value.trim() || undefined })} onBlur={(e) => set({ category: e.target.value.trim() || undefined })} />
        <SkillPicker value={skills} onChange={(ids) => set({ skills: ids.length ? ids.join(',') : undefined })} placeholder="Requires any of these skills" />
        {filtered ? (
          <Button
            variant="ghost"
            icon={<X className="size-4" />}
            onClick={() => {
              setSearch('');
              setParams(new URLSearchParams(), { replace: true });
            }}
          >
            Clear
          </Button>
        ) : (
          <span className="hidden lg:block" />
        )}
      </div>

      {isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState error={error} onRetry={refetch} />
        </div>
      ) : data.projects.length === 0 ? (
        <div className="card">
          {filtered ? (
            <EmptyState icon={<Search className="size-5" />} title="No projects match these filters" description="Try fewer skills or a broader search." />
          ) : mine ? (
            <EmptyState
              icon={<FolderKanban className="size-5" />}
              title="You are not on any project yet"
              description={canCreate ? 'Create a project, or explore and get invited by a leader.' : 'Explore projects that match your skills. Project leaders invite members to join.'}
              action={<ButtonLink to="/projects" icon={<Compass className="size-4" />}>Explore projects</ButtonLink>}
            />
          ) : (
            <EmptyState icon={<Compass className="size-5" />} title="No projects yet" description={canCreate ? 'Be the first to create one.' : 'Check back soon.'} action={canCreate && <ButtonLink to="/projects/new">New project</ButtonLink>} />
          )}
        </div>
      ) : (
        <>
          <div className={`grid gap-4 transition-opacity md:grid-cols-2 xl:grid-cols-3 ${isFetching ? 'opacity-70' : ''}`}>
            {data.projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
          <Pagination pagination={data.pagination} onPage={(p) => set({ page: String(p) })} />
        </>
      )}
    </>
  );
}
