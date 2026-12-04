import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { tasksApi, type ProjectTasksQuery } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Form';
import { Card, Segmented } from '@/components/ui/Layout';
import { Callout, EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { PriorityBadge, TaskStatusBadge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/components/ui/cn';
import { TASK_PRIORITIES, TASK_PRIORITY_LABEL, TASK_STATUSES, TASK_STATUS_LABEL } from '@/lib/labels';
import { deadlineInfo } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { STATUS_COLOR } from '@/components/charts/Charts';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';
import { useProject, type ProjectContext } from '@/features/projects/ProjectLayout';
import { TaskCard } from './TaskCard';
import { TaskFormDialog } from './TaskFormDialog';
import { canChangeStatus, useTaskStatus } from './useTaskStatus';

const LIMIT = 100;

export default function TaskBoardTab() {
  const ctx = useProject();
  const { project, canManage, user } = ctx;
  const navigate = useNavigate();
  const [view, setView] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<TaskPriority | ''>('');
  const [assignee, setAssignee] = useState('');
  const [overdue, setOverdue] = useState(false);
  const [sort, setSort] = useState<'newest' | 'deadline' | 'priority'>('deadline');
  const [creating, setCreating] = useState<TaskStatus | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [dropCol, setDropCol] = useState<TaskStatus | null>(null);
  const status = useTaskStatus();
  const q = useDebounced(search.trim());

  const query: ProjectTasksQuery = { limit: LIMIT, search: q || undefined, priority: priority || undefined, assignee: assignee || undefined, overdue: overdue ? 'true' : undefined, sort };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.tasks(project.id, query), queryFn: () => tasksApi.list(project.id, query), placeholderData: keepPreviousData });
  const tasks = data?.tasks ?? [];
  const byStatus = (s: TaskStatus) => tasks.filter((t) => t.status === s);
  const taskUrl = (t: Task) => `/projects/${project.id}/tasks/${t.id}`;
  const filtered = !!(q || priority || assignee || overdue);

  const drop = (s: TaskStatus) => {
    const t = tasks.find((x) => x.id === dragId);
    setDragId(null);
    setDropCol(null);
    if (t && t.status !== s) status.mutate({ projectId: project.id, taskId: t.id, status: s });
  };

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className="field h-9 pl-9" />
          </div>
          <Select aria-label="Priority" className="h-9 w-auto" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority | '')}>
            <option value="">Any priority</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {TASK_PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
          <Select aria-label="Assignee" className="h-9 w-auto" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Anyone</option>
            <option value="me">Assigned to me</option>
            {project.members
              .filter((m) => m.user.id !== user.id)
              .map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
          </Select>
          <Select aria-label="Sort" className="h-9 w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="deadline">Nearest deadline</option>
            <option value="priority">Highest priority</option>
            <option value="newest">Newest</option>
          </Select>
          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm text-ink-2 select-none hover:border-line-strong">
            <input type="checkbox" checked={overdue} onChange={(e) => setOverdue(e.target.checked)} className="accent-brand-500" />
            Overdue only
          </label>
        </div>
        <div className="flex items-center gap-2">
          <Segmented label="View" value={view} onChange={setView} options={[{ value: 'board', label: 'Board' }, { value: 'list', label: 'List' }]} />
          {canManage && (
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating('TODO')}>
              Add task
            </Button>
          )}
        </div>
      </div>

      {!canManage && (
        <p className="mb-4 text-[13px] text-ink-3">The project leader creates and assigns tasks. You can move tasks assigned to you between statuses.</p>
      )}
      {data && data.pagination.total > LIMIT && (
        <Callout tone="warn" className="mb-4">
          Showing the first {LIMIT} of {data.pagination.total} tasks. Use the filters to narrow the board.
        </Callout>
      )}

      {isPending ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : tasks.length === 0 && !filtered ? (
        <Card>
          <EmptyState
            icon={<ClipboardList className="size-5" />}
            title="No tasks yet"
            description={canManage ? 'Break the work into tasks, assign them and set deadlines.' : 'The project leader has not created any tasks yet.'}
            action={canManage && <Button icon={<Plus className="size-4" />} onClick={() => setCreating('TODO')}>Add the first task</Button>}
          />
        </Card>
      ) : view === 'board' ? (
        <div className="grid gap-4 md:grid-cols-3">
          {TASK_STATUSES.map((s) => (
            <section
              key={s}
              aria-label={TASK_STATUS_LABEL[s]}
              onDragOver={(e) => {
                if (dragId === null) return;
                e.preventDefault();
                setDropCol(s);
              }}
              onDragLeave={() => setDropCol((c) => (c === s ? null : c))}
              onDrop={() => drop(s)}
              className={cn('flex min-h-64 flex-col rounded-xl border bg-surface/60 transition-colors', dropCol === s ? 'border-brand-400/60 bg-brand-500/[0.06]' : 'border-line')}
            >
              <header className="flex items-center justify-between px-4 py-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <span className="size-2.5 rounded-[3px]" style={{ background: STATUS_COLOR[s] }} aria-hidden />
                  {TASK_STATUS_LABEL[s]}
                  <span className="rounded bg-white/[0.06] px-1.5 text-xs font-medium text-ink-3 tabular-nums">{byStatus(s).length}</span>
                </h3>
                {canManage && (
                  <button onClick={() => setCreating(s)} className="rounded p-1 text-ink-3 hover:bg-white/[0.06] hover:text-ink" aria-label={`Add task to ${TASK_STATUS_LABEL[s]}`}>
                    <Plus className="size-4" />
                  </button>
                )}
              </header>
              <div className="flex flex-1 flex-col gap-2.5 px-3 pb-3">
                {byStatus(s).map((t) => {
                  const movable = canChangeStatus(canManage, user.id, t.assignedToId);
                  return (
                    <TaskCard
                      key={t.id}
                      task={t}
                      to={taskUrl(t)}
                      draggable={movable}
                      dragging={dragId === t.id}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        setDragId(t.id);
                      }}
                    />
                  );
                })}
                {byStatus(s).length === 0 && <p className="rounded-lg border border-dashed border-line py-6 text-center text-xs text-ink-3">{filtered ? 'No matching tasks' : 'Nothing here'}</p>}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <TaskList tasks={tasks} ctx={ctx} onOpen={(t) => navigate(taskUrl(t))} />
      )}

      <TaskFormDialog open={creating !== null} onClose={() => setCreating(null)} projectId={project.id} members={project.members} initialStatus={creating ?? 'TODO'} />
      <Outlet context={ctx} />
    </>
  );
}

function TaskList({ tasks, ctx, onOpen }: { tasks: Task[]; ctx: ProjectContext; onOpen: (t: Task) => void }) {
  const status = useTaskStatus();
  if (!tasks.length) return <Card><EmptyState title="No matching tasks" description="Try different filters." /></Card>;
  return (
    <Card className="relative overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-3">
            <th className="px-4 py-3 font-medium">Task</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Priority</th>
            <th className="px-4 py-3 font-medium">Assignee</th>
            <th className="px-4 py-3 font-medium">Deadline</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {tasks.map((t) => {
            const due = deadlineInfo(t.deadline, t.status === 'DONE');
            const movable = canChangeStatus(ctx.canManage, ctx.user.id, t.assignedToId);
            return (
              <tr key={t.id} className="cursor-pointer hover:bg-white/[0.02]" onClick={() => onOpen(t)}>
                <td className="px-4 py-3 font-medium">
                  <button className="text-left hover:text-brand-200" onClick={() => onOpen(t)}>
                    {t.title}
                  </button>
                </td>
                <td className="px-4 py-3" onClick={(e) => movable && e.stopPropagation()}>
                  {movable ? (
                    <Select
                      aria-label={`Status of ${t.title}`}
                      className="h-8 w-36 text-[13px]"
                      value={t.status}
                      onChange={(e) => status.mutate({ projectId: t.projectId, taskId: t.id, status: e.target.value as TaskStatus })}
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {TASK_STATUS_LABEL[s]}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <TaskStatusBadge status={t.status} />
                  )}
                </td>
                <td className="px-4 py-3">
                  <PriorityBadge priority={t.priority} />
                </td>
                <td className="px-4 py-3">
                  {t.assignee ? (
                    <span className="flex items-center gap-2">
                      <Avatar id={t.assignee.id} name={t.assignee.name} size="xs" />
                      {t.assignee.name}
                    </span>
                  ) : (
                    <span className="text-ink-3">Unassigned</span>
                  )}
                </td>
                <td className={cn('px-4 py-3 text-[13px]', due.tone === 'danger' ? 'text-danger' : due.tone === 'warn' ? 'text-warn' : 'text-ink-3')}>{due.text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
