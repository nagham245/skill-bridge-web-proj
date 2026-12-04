import { Link } from 'react-router';
import { CalendarClock, GripVertical } from 'lucide-react';
import type { Task } from '@/lib/types';
import { PriorityBadge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/components/ui/cn';
import { deadlineInfo } from '@/lib/format';

const toneText = { muted: 'text-ink-3', ok: 'text-ink-2', warn: 'text-warn', danger: 'text-danger' };

export function TaskCard({ task, to, draggable, onDragStart, dragging }: { task: Task; to: string; draggable?: boolean; onDragStart?: (e: React.DragEvent) => void; dragging?: boolean }) {
  const due = deadlineInfo(task.deadline, task.status === 'DONE');
  return (
    <Link
      to={to}
      draggable={draggable}
      onDragStart={onDragStart}
      className={cn(
        'group block rounded-lg border border-line bg-surface-2 p-3.5 transition-[border-color,background-color,opacity] hover:border-line-strong hover:bg-surface-3',
        dragging && 'opacity-40',
        draggable && 'cursor-grab active:cursor-grabbing'
      )}
    >
      <div className="flex items-start gap-2">
        <p className={cn('flex-1 text-sm leading-snug font-medium', task.status === 'DONE' && 'text-ink-3 line-through decoration-ink-3/50')}>{task.title}</p>
        {draggable && <GripVertical className="size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <PriorityBadge priority={task.priority} />
          <span className={cn('flex items-center gap-1 truncate text-xs', toneText[due.tone])}>
            <CalendarClock className="size-3.5 shrink-0" aria-hidden />
            {due.text}
          </span>
        </div>
        {task.assignee ? (
          <span title={`Assigned to ${task.assignee.name}`}>
            <Avatar id={task.assignee.id} name={task.assignee.name} size="xs" />
          </span>
        ) : (
          <span className="text-[11px] text-ink-3">Unassigned</span>
        )}
      </div>
    </Link>
  );
}
