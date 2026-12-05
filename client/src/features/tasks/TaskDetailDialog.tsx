import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Pencil, Trash2, UserRound, Flag, Clock } from 'lucide-react';
import { tasksApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { Dialog, ConfirmDialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { ErrorState, Spinner } from '@/components/ui/Feedback';
import { PriorityBadge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { deadlineInfo, formatDateTime, timeAgo } from '@/lib/format';
import { TASK_STATUSES, TASK_STATUS_LABEL } from '@/lib/labels';
import type { ProjectContext } from '@/features/projects/ProjectLayout';
import { STATUS_COLOR } from '@/components/charts/Charts';
import { TaskFormDialog } from './TaskFormDialog';
import { canChangeStatus, useTaskStatus } from './useTaskStatus';
import { TaskComments } from './TaskComments';

export default function TaskDetailDialog() {
  const { project, canManage, user } = useOutletContext<ProjectContext>();
  const { taskId } = useParams();
  const id = Number(taskId);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const status = useTaskStatus();
  const close = () => navigate(`/projects/${project.id}/tasks`);
  const { data: task, isPending, error, refetch } = useQuery({ queryKey: qk.task(project.id, id), queryFn: () => tasksApi.get(project.id, id), enabled: id > 0 });

  const remove = useMutation({
    mutationFn: () => tasksApi.remove(project.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.tasks(project.id) });
      qc.invalidateQueries({ queryKey: qk.analytics(project.id) });
      qc.invalidateQueries({ queryKey: qk.myTasks() });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      qc.removeQueries({ queryKey: qk.task(project.id, id) });
      toast.success('Task deleted');
      close();
    },
    onError: (err) => toast.error('Could not delete the task', errorMessage(err)),
  });

  const movable = task ? canChangeStatus(canManage, user.id, task.assignedToId) : false;
  const due = task ? deadlineInfo(task.deadline, task.status === 'DONE') : null;

  return (
    <>
      <Dialog
        open={!editing && !confirmDelete}
        onClose={close}
        size="lg"
        title={task ? task.title : 'Task'}
        description={task ? `In ${project.title}` : undefined}
        footer={
          task &&
          canManage && (
            <>
              <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)} className="mr-auto">
                Delete
              </Button>
              <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
                Edit task
              </Button>
            </>
          )
        }
      >
        {isPending ? (
          <div className="py-10 text-center">
            <Spinner />
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <div className="space-y-6">
            <div>
              <p className="label-eyebrow mb-2">Status</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Task status">
                {TASK_STATUSES.map((s) => (
                  <button
                    key={s}
                    role="radio"
                    aria-checked={task.status === s}
                    disabled={!movable || status.isPending}
                    onClick={() => task.status !== s && status.mutate({ projectId: project.id, taskId: task.id, status: s })}
                    className={cn(
                      'inline-flex h-8.5 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-colors disabled:cursor-not-allowed',
                      task.status === s ? 'border-brand-400/60 bg-brand-500/15 text-ink' : 'border-line text-ink-3 enabled:hover:border-line-strong enabled:hover:text-ink-2'
                    )}
                  >
                    <span className="size-2 rounded-full" style={{ background: STATUS_COLOR[s] }} aria-hidden />
                    {TASK_STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
              {!movable && <p className="mt-2 text-xs text-ink-3">Only the assignee and the project leader can change the status.</p>}
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="flex gap-3">
                <UserRound className="mt-0.5 size-4 text-ink-3" />
                <div>
                  <dt className="text-xs text-ink-3">Assignee</dt>
                  <dd className="mt-1 text-sm">
                    {task.assignee ? (
                      <Link to={task.assignee.id === user.id ? '/profile' : `/users/${task.assignee.id}`} className="flex items-center gap-2 hover:text-brand-200">
                        <Avatar id={task.assignee.id} name={task.assignee.name} size="xs" />
                        {task.assignee.name}
                        {task.assignee.id === user.id && <span className="text-ink-3">(you)</span>}
                      </Link>
                    ) : (
                      <span className="text-ink-3">Unassigned</span>
                    )}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <CalendarClock className="mt-0.5 size-4 text-ink-3" />
                <div>
                  <dt className="text-xs text-ink-3">Deadline</dt>
                  <dd className={cn('mt-1 text-sm', due?.tone === 'danger' && 'text-danger', due?.tone === 'warn' && 'text-warn')}>
                    {task.deadline ? `${formatDateTime(task.deadline)} · ${due?.text}` : 'No deadline'}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Flag className="mt-0.5 size-4 text-ink-3" />
                <div>
                  <dt className="text-xs text-ink-3">Priority</dt>
                  <dd className="mt-1">
                    <PriorityBadge priority={task.priority} />
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Clock className="mt-0.5 size-4 text-ink-3" />
                <div>
                  <dt className="text-xs text-ink-3">History</dt>
                  <dd className="mt-1 text-sm text-ink-2">
                    Created {timeAgo(task.createdAt)}
                    {task.createdBy && ` by ${task.createdBy.name}`}
                    <br />
                    <span className="text-ink-3">Updated {timeAgo(task.updatedAt)}</span>
                  </dd>
                </div>
              </div>
            </dl>
            <div>
              <p className="label-eyebrow mb-2">Description</p>
              {task.description ? <p className="text-sm leading-relaxed whitespace-pre-line text-ink-2">{task.description}</p> : <p className="text-sm text-ink-3">No description.</p>}
            </div>
            <div className="border-t border-line pt-5">
              <TaskComments projectId={project.id} taskId={task.id} members={project.members} me={{ id: user.id, name: user.name }} canModerate={canManage} />
            </div>
          </div>
        )}
      </Dialog>
      {task && <TaskFormDialog open={editing} onClose={() => setEditing(false)} projectId={project.id} members={project.members} task={task} />}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        danger
        title="Delete this task?"
        description={task ? `“${task.title}” is removed for everyone.` : undefined}
        confirmLabel="Delete task"
      />
    </>
  );
}
