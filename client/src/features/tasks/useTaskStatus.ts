import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { useToast } from '@/components/ui/Toast';
import type { TaskStatus } from '@/lib/types';

/** Status change: allowed for the project leader/admin and for the task's assignee (status only). */
export function useTaskStatus() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ projectId, taskId, status }: { projectId: number; taskId: number; status: TaskStatus }) => tasksApi.update(projectId, taskId, { status }),
    onSuccess: (task) => {
      qc.setQueryData(qk.task(task.projectId, task.id), task);
      qc.invalidateQueries({ queryKey: qk.tasks(task.projectId) });
      qc.invalidateQueries({ queryKey: qk.analytics(task.projectId) });
      qc.invalidateQueries({ queryKey: qk.myTasks() });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      qc.invalidateQueries({ queryKey: qk.ledProjects });
    },
    onError: (err) => toast.error('Could not update the task', errorMessage(err)),
  });
}

export const canChangeStatus = (canManage: boolean, userId: number, assignedToId: number | null) => canManage || assignedToId === userId;
