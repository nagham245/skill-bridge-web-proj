import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Equal, Lock, Globe2 } from 'lucide-react';
import { cn } from './cn';
import type { ProjectStatus, Role, TaskPriority, TaskStatus, InvitationStatus, Visibility, Proficiency } from '@/lib/types';
import {
  INVITATION_STATUS_LABEL,
  PROFICIENCY_LABEL,
  PROJECT_STATUS_LABEL,
  ROLE_LABEL,
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  VISIBILITY_LABEL,
} from '@/lib/labels';

const tones = {
  neutral: 'border-line-strong/80 bg-white/[0.03] text-ink-2',
  brand: 'border-brand-400/30 bg-brand-500/12 text-brand-200',
  ok: 'border-ok/25 bg-ok/10 text-[#7fdcb6]',
  warn: 'border-warn/25 bg-warn/10 text-[#f1c27d]',
  danger: 'border-danger/25 bg-danger/10 text-[#ff9aa5]',
  info: 'border-info/25 bg-info/10 text-[#9ccbf5]',
};
export type Tone = keyof typeof tones;

export function Badge({ tone = 'neutral', children, className, dot, icon }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex h-5.5 items-center gap-1.5 rounded-md border px-2 text-[11.5px] font-medium whitespace-nowrap', tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {icon}
      {children}
    </span>
  );
}

const projectTone: Record<ProjectStatus, Tone> = { OPEN: 'info', IN_PROGRESS: 'brand', COMPLETED: 'ok', ARCHIVED: 'neutral' };
export const ProjectStatusBadge = ({ status }: { status: ProjectStatus }) => (
  <Badge tone={projectTone[status]} dot>
    {PROJECT_STATUS_LABEL[status]}
  </Badge>
);

export const VisibilityBadge = ({ visibility }: { visibility: Visibility }) => (
  <Badge icon={visibility === 'PRIVATE' ? <Lock className="size-3" aria-hidden /> : <Globe2 className="size-3" aria-hidden />}>{VISIBILITY_LABEL[visibility]}</Badge>
);

const taskTone: Record<TaskStatus, Tone> = { TODO: 'neutral', IN_PROGRESS: 'brand', DONE: 'ok' };
export const TaskStatusBadge = ({ status }: { status: TaskStatus }) => (
  <Badge tone={taskTone[status]} dot>
    {TASK_STATUS_LABEL[status]}
  </Badge>
);

const priorityTone: Record<TaskPriority, Tone> = { LOW: 'info', MEDIUM: 'warn', HIGH: 'danger' };
const PriorityIcon = { LOW: ArrowDown, MEDIUM: Equal, HIGH: ArrowUp };
export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const Icon = PriorityIcon[priority];
  return (
    <Badge tone={priorityTone[priority]} icon={<Icon className="size-3" aria-hidden />}>
      {TASK_PRIORITY_LABEL[priority]}
    </Badge>
  );
}

const roleTone: Record<Role, Tone> = { ADMIN: 'danger', LEADER: 'brand', MEMBER: 'neutral' };
export const RoleBadge = ({ role }: { role: Role }) => <Badge tone={roleTone[role]}>{ROLE_LABEL[role]}</Badge>;

const invTone: Record<InvitationStatus, Tone> = { PENDING: 'warn', ACCEPTED: 'ok', REJECTED: 'danger', CANCELLED: 'neutral' };
export const InvitationStatusBadge = ({ status }: { status: InvitationStatus }) => (
  <Badge tone={invTone[status]} dot>
    {INVITATION_STATUS_LABEL[status]}
  </Badge>
);

/** Skill chip with an optional 3-step level meter. */
export function SkillChip({ name, level, highlight, className }: { name: string; level?: Proficiency; highlight?: 'matched' | 'missing'; className?: string }) {
  const steps = level ? { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3 }[level] : 0;
  return (
    <span
      className={cn(
        'inline-flex h-6.5 items-center gap-2 rounded-md border px-2.5 text-xs',
        highlight === 'matched' && 'border-ok/30 bg-ok/[0.08] text-[#9be3c6]',
        highlight === 'missing' && 'border-dashed border-line-strong text-ink-3',
        !highlight && 'border-brand-400/20 bg-brand-500/[0.08] text-brand-100',
        className
      )}
      title={level ? `${name} · ${PROFICIENCY_LABEL[level]}` : name}
    >
      {name}
      {level && (
        <span className="flex gap-0.5" aria-label={PROFICIENCY_LABEL[level]}>
          {[1, 2, 3].map((i) => (
            <span key={i} className={cn('h-2.5 w-1 rounded-full', i <= steps ? 'bg-current' : 'bg-current opacity-25')} />
          ))}
        </span>
      )}
    </span>
  );
}
