import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, CircleDashed, Info, Mail } from 'lucide-react';
import { invitationsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { Card, CardHeader, ProgressBar } from '@/components/ui/Layout';
import { SkillChip, Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Callout } from '@/components/ui/Feedback';
import { ButtonLink } from '@/components/ui/Button';
import { formatDate } from '@/lib/format';
import { PROFICIENCY_LABEL } from '@/lib/labels';
import { useProject } from './ProjectLayout';
import { MatchPill } from './ProjectCard';
import { JoinRequestButton } from '@/features/joinRequests/JoinRequestButton';

function JoinCallout() {
  const { project } = useProject();
  const jr = project.viewer.joinRequest;
  if (project.status === 'COMPLETED' || project.status === 'ARCHIVED') {
    return <Callout tone="info" title="This project is closed">It is no longer taking new members.</Callout>;
  }
  const text =
    jr?.status === 'PENDING'
      ? `${project.leader.name} will review your request.`
      : jr?.status === 'REJECTED'
        ? 'Your last request was declined. You can ask again.'
        : 'Send a short request to the project leader.';
  return (
    <Callout
      tone={jr?.status === 'PENDING' ? 'warn' : 'info'}
      title={jr?.status === 'PENDING' ? 'Request sent' : 'Want to join this team?'}
      action={<JoinRequestButton projectId={project.id} projectTitle={project.title} status={jr?.status} requestId={jr?.id} size="sm" allowWithdraw />}
    >
      {text}
    </Callout>
  );
}

export default function ProjectOverviewTab() {
  const { project, isMember, user } = useProject();
  const match = project.match;
  const matched = new Set(match?.matched ?? []);
  // Outsiders: check for a pending invitation to this project so they can answer it here.
  const inv = useQuery({ queryKey: qk.invitations({ status: 'PENDING', limit: 50 }), queryFn: () => invitationsApi.mine({ status: 'PENDING', limit: 50 }), enabled: !isMember });
  const pendingHere = inv.data?.invitations.find((i) => i.project.id === project.id);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {!isMember && user.role !== 'ADMIN' && (
          pendingHere ? (
            <Callout tone="ok" title={`${pendingHere.sender.name} invited you to join this project`} action={<ButtonLink to="/invitations" size="sm" icon={<Mail className="size-3.5" />}>Respond</ButtonLink>}>
              {pendingHere.message || 'Accept the invitation to join the team.'}
            </Callout>
          ) : (
            <JoinCallout />
          )
        )}
        <Card className="p-5">
          <h2 className="label-eyebrow">About this project</h2>
          <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-ink-2">{project.description}</p>
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-ink-3">Created</dt>
              <dd className="mt-1">{formatDate(project.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Last updated</dt>
              <dd className="mt-1">{formatDate(project.updatedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Category</dt>
              <dd className="mt-1">{project.category ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Members</dt>
              <dd className="mt-1">{project.memberCount}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Required skills" description={project.skills.length ? 'Green skills are ones you already have.' : undefined} />
          <div className="px-5 pb-5">
            {project.skills.length === 0 ? (
              <p className="text-sm text-ink-3">This project does not list required skills.</p>
            ) : (
              <ul className="divide-y divide-line">
                {project.skills.map((s) => (
                  <li key={s.skill.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="flex items-center gap-2.5 text-sm">
                      {matched.has(s.skill.name) ? <CheckCircle2 className="size-4 text-ok" aria-label="You have this skill" /> : <CircleDashed className="size-4 text-ink-3" aria-label="You do not have this skill" />}
                      {s.skill.name}
                      {s.skill.category && <span className="text-xs text-ink-3">{s.skill.category}</span>}
                    </span>
                    <Badge>{PROFICIENCY_LABEL[s.requiredLevel]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        {match && match.totalRequired > 0 && (
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Your match</h2>
              <MatchPill score={match.score} explanation={match.explanation} />
            </div>
            <ProgressBar value={match.score} className="mt-4" label="Skill match" tone={match.score >= 75 ? 'ok' : 'brand'} />
            <p className="mt-2.5 text-[13px] text-ink-3">{match.explanation}</p>
            {match.missing.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs text-ink-3">
                  <Info className="size-3.5" /> Skills you could add
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {match.missing.map((m) => (
                    <SkillChip key={m} name={m} highlight="missing" />
                  ))}
                </div>
                <Link to="/profile/edit" className="mt-3 inline-block text-[13px] font-medium text-brand-300 hover:text-brand-200">
                  Update my skills
                </Link>
              </div>
            )}
          </Card>
        )}
        <Card>
          <CardHeader title="Team" description={`${project.memberCount} ${project.memberCount === 1 ? 'person' : 'people'}`} />
          <ul className="px-2 pb-3">
            {project.members.map((m) => (
              <li key={m.user.id}>
                <Link to={m.user.id === user.id ? '/profile' : `/users/${m.user.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-white/[0.03]">
                  <Avatar id={m.user.id} name={m.user.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {m.user.name}
                    {m.user.id === user.id && <span className="text-ink-3"> (you)</span>}
                  </span>
                  {m.projectRole === 'LEADER' ? <Badge tone="brand">Leader</Badge> : <span className="text-xs text-ink-3">Joined {formatDate(m.joinedAt, { month: 'short', day: 'numeric' })}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
