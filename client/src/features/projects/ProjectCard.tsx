import { Link } from 'react-router';
import { Users, Lock } from 'lucide-react';
import type { Project } from '@/lib/types';
import { ProjectStatusBadge, SkillChip } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/components/ui/cn';
import { formatDate } from '@/lib/format';

export function MatchPill({ score, explanation, className }: { score: number; explanation: string; className?: string }) {
  const tone = score >= 75 ? 'text-ok border-ok/30 bg-ok/10' : score >= 40 ? 'text-warn border-warn/30 bg-warn/10' : 'text-ink-2 border-line-strong bg-white/[0.03]';
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums', tone, className)} title={explanation}>
      {score}% match
    </span>
  );
}

export function ProjectCard({ project }: { project: Project }) {
  const matched = new Set(project.match?.matched ?? []);
  return (
    <Link
      to={`/projects/${project.id}`}
      className="card group flex flex-col p-5 transition-[border-color,transform,background-color] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-2/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <ProjectStatusBadge status={project.status} />
          {project.visibility === 'PRIVATE' && (
            <span className="inline-flex items-center gap-1 text-xs text-ink-3">
              <Lock className="size-3" /> Private
            </span>
          )}
        </div>
        {project.match && project.match.totalRequired > 0 && <MatchPill score={project.match.score} explanation={project.match.explanation} />}
      </div>
      <h3 className="mt-3.5 text-[15px] font-semibold group-hover:text-brand-100">{project.title}</h3>
      {project.category && <p className="mt-0.5 text-xs text-ink-3">{project.category}</p>}
      <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-ink-3">{project.description}</p>
      {project.skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {project.skills.slice(0, 5).map((s) => (
            <SkillChip key={s.skill.id} name={s.skill.name} highlight={matched.has(s.skill.name) ? 'matched' : undefined} />
          ))}
          {project.skills.length > 5 && <span className="self-center text-xs text-ink-3">+{project.skills.length - 5}</span>}
        </div>
      )}
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4 text-xs text-ink-3 [margin-top:max(1.25rem,auto)]">
        <span className="flex min-w-0 items-center gap-2">
          <Avatar id={project.leader.id} name={project.leader.name} size="xs" />
          <span className="truncate">{project.leader.name}</span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="flex items-center gap-1">
            <Users className="size-3.5" />
            {project.memberCount}
          </span>
          <span>{formatDate(project.createdAt, { month: 'short', day: 'numeric' })}</span>
        </span>
      </div>
    </Link>
  );
}
