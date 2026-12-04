import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CheckSquare, Search } from 'lucide-react';
import { projectsApi, usersApi, type MyTasksQuery } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { Card, PageHeader, Pagination } from '@/components/ui/Layout';
import { Select } from '@/components/ui/Form';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { PriorityBadge } from '@/components/ui/Badge';
import { cn } from '@/components/ui/cn';
import { deadlineInfo } from '@/lib/format';
import { TASK_PRIORITIES, TASK_PRIORITY_LABEL, TASK_STATUSES, TASK_STATUS_LABEL } from '@/lib/labels';
import { useDebounced } from '@/lib/useDebounced';
import type { TaskPriority, TaskStatus } from '@/lib/types';
import { useTaskStatus } from './useTaskStatus';

export default function MyTasksPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [priority, setPriority] = useState<TaskPriority | ''>('');
  const [projectId, setProjectId] = useState('');
  const [overdue, setOverdue] = useState(false);
  const [sort, setSort] = useState<'deadline' | 'priority' | 'newest'>('deadline');
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const statusMut = useTaskStatus();

  const query: MyTasksQuery = { page, limit: 20, search: q || undefined, status: status || undefined, priority: priority || undefined, projectId: projectId ? Number(projectId) : undefined, overdue: overdue ? 'true' : undefined, sort };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.myTasks(query), queryFn: () => usersApi.myTasks(query), placeholderData: keepPreviousData });
  const projects = useQuery({ queryKey: qk.projects({ mine: 'true', limit: 50 }), queryFn: () => projectsApi.list({ mine: 'true', limit: 50 }) });
  const reset = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <PageHeader title="My tasks" description="Everything assigned to you, across all of your projects." />
      <div className="card mb-5 flex flex-wrap items-center gap-2 p-3">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input type="search" value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className="field h-9 pl-9" />
        </div>
        <Select aria-label="Status" className="h-9 w-auto" value={status} onChange={(e) => reset(setStatus)(e.target.value as TaskStatus | '')}>
          <option value="">Any status</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
        <Select aria-label="Priority" className="h-9 w-auto" value={priority} onChange={(e) => reset(setPriority)(e.target.value as TaskPriority | '')}>
          <option value="">Any priority</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {TASK_PRIORITY_LABEL[p]}
            </option>
          ))}
        </Select>
        <Select aria-label="Project" className="h-9 w-auto max-w-56" value={projectId} onChange={(e) => reset(setProjectId)(e.target.value)}>
          <option value="">All projects</option>
          {projects.data?.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort" className="h-9 w-auto" value={sort} onChange={(e) => reset(setSort)(e.target.value as typeof sort)}>
          <option value="deadline">Nearest deadline</option>
          <option value="priority">Highest priority</option>
          <option value="newest">Newest</option>
        </Select>
        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm text-ink-2 select-none">
          <input type="checkbox" checked={overdue} onChange={(e) => reset(setOverdue)(e.target.checked)} className="accent-brand-500" />
          Overdue only
        </label>
      </div>

      <Card>
        {isPending ? (
          <SkeletonRows className="p-4" rows={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.tasks.length === 0 ? (
          <EmptyState icon={<CheckSquare className="size-5" />} title="No tasks here" description="Tasks assigned to you by a project leader show up on this page." />
        ) : (
          <ul className="divide-y divide-line">
            {data.tasks.map((t) => {
              const due = deadlineInfo(t.deadline, t.status === 'DONE');
              return (
                <li key={t.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                  <div className="min-w-0 flex-1">
                    <Link to={`/projects/${t.project.id}/tasks/${t.id}`} className={cn('block truncate text-sm font-medium hover:text-brand-200', t.status === 'DONE' && 'text-ink-3 line-through')}>
                      {t.title}
                    </Link>
                    <Link to={`/projects/${t.project.id}`} className="text-xs text-ink-3 hover:text-ink-2">
                      {t.project.title}
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <PriorityBadge priority={t.priority} />
                    <span className={cn('w-32 text-xs', due.tone === 'danger' ? 'text-danger' : due.tone === 'warn' ? 'text-warn' : 'text-ink-3')}>{due.text}</span>
                    <Select
                      aria-label={`Status of ${t.title}`}
                      className="h-8 w-36 text-[13px]"
                      value={t.status}
                      disabled={statusMut.isPending && statusMut.variables?.taskId === t.id}
                      onChange={(e) => statusMut.mutate({ projectId: t.project.id, taskId: t.id, status: e.target.value as TaskStatus })}
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {TASK_STATUS_LABEL[s]}
                        </option>
                      ))}
                    </Select>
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
