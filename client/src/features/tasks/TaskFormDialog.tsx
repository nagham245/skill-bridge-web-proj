import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { applyServerErrors } from '@/lib/forms';
import { fromLocalInput, toLocalInput } from '@/lib/format';
import { TASK_PRIORITIES, TASK_PRIORITY_LABEL, TASK_STATUSES, TASK_STATUS_LABEL } from '@/lib/labels';
import type { MemberBasic, Task, TaskStatus } from '@/lib/types';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { Callout } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';

// Mirrors the backend: title 2-150, description <= 2000, assignee must be a member.
const schema = z.object({
  title: z.string().trim().min(2, 'At least 2 characters').max(150, 'At most 150 characters'),
  description: z.string().max(2000, 'At most 2000 characters'),
  deadline: z.string(),
  assignedToId: z.string(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']),
});
type Values = z.infer<typeof schema>;

export function TaskFormDialog({
  open,
  onClose,
  projectId,
  members,
  task,
  initialStatus = 'TODO',
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  projectId: number;
  members: MemberBasic[];
  task?: Task;
  initialStatus?: TaskStatus;
  onSaved?: (t: Task) => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const defaults = (): Values => ({
    title: task?.title ?? '',
    description: task?.description ?? '',
    deadline: toLocalInput(task?.deadline),
    assignedToId: task?.assignedToId ? String(task.assignedToId) : '',
    priority: task?.priority ?? 'MEDIUM',
    status: task?.status ?? initialStatus,
  });
  const { register, handleSubmit, reset, setError, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults() });

  useEffect(() => {
    if (open) {
      reset(defaults());
      setFormError(null);
    }
  }, [open, task?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const body = {
      title: v.title,
      description: v.description.trim() ? v.description : null,
      deadline: fromLocalInput(v.deadline),
      assignedToId: v.assignedToId ? Number(v.assignedToId) : null,
      priority: v.priority,
      status: v.status,
    };
    try {
      const saved = task ? await tasksApi.update(projectId, task.id, body) : await tasksApi.create(projectId, body);
      qc.setQueryData(qk.task(projectId, saved.id), saved);
      qc.invalidateQueries({ queryKey: qk.tasks(projectId) });
      qc.invalidateQueries({ queryKey: qk.analytics(projectId) });
      qc.invalidateQueries({ queryKey: qk.myTasks() });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      qc.invalidateQueries({ queryKey: qk.ledProjects });
      toast.success(task ? 'Task updated' : 'Task created');
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['title', 'description', 'deadline', 'assignedToId', 'priority', 'status']));
    }
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onSubmit} loading={formState.isSubmitting}>
            {task ? 'Save task' : 'Create task'}
          </Button>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <Callout tone="danger">{formError}</Callout>}
        <Field label="Title" required error={formState.errors.title?.message}>
          {(p) => <Input {...p} data-autofocus {...register('title')} />}
        </Field>
        <Field label="Description" error={formState.errors.description?.message}>
          {(p) => <Textarea {...p} rows={4} {...register('description')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Assignee" hint="Only project members can be assigned." error={formState.errors.assignedToId?.message}>
            {(p) => (
              <Select {...p} {...register('assignedToId')}>
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.name}
                    {m.projectRole === 'LEADER' ? ' (leader)' : ''}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Deadline" error={formState.errors.deadline?.message}>
            {(p) => <Input {...p} type="datetime-local" {...register('deadline')} />}
          </Field>
          <Field label="Priority">
            {(p) => (
              <Select {...p} {...register('priority')}>
                {TASK_PRIORITIES.map((x) => (
                  <option key={x} value={x}>
                    {TASK_PRIORITY_LABEL[x]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Status">
            {(p) => (
              <Select {...p} {...register('status')}>
                {TASK_STATUSES.map((x) => (
                  <option key={x} value={x}>
                    {TASK_STATUS_LABEL[x]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
