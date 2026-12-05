import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Crown, MailPlus, Search, Sparkles, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { joinRequestsApi, projectsApi, teamApi, usersApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { Card, CardHeader, Pagination, Segmented } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { Select, Textarea, Field } from '@/components/ui/Form';
import { Callout, EmptyState, ErrorState, SkeletonRows, Spinner } from '@/components/ui/Feedback';
import { Badge, InvitationStatusBadge, SkillChip } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { AVAILABILITY_LABEL, INVITATION_STATUS_LABEL } from '@/lib/labels';
import { formatDate, timeAgo } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import type { InvitationStatus, Member, ProjectRole } from '@/lib/types';
import { useProject } from './ProjectLayout';
import { MatchPill } from './ProjectCard';

export default function TeamTab() {
  const { project, canManage } = useProject();
  return (
    <div className="space-y-6">
      {canManage && <JoinRequestsCard />}
      <MembersCard />
      {canManage && <InvitationsCard projectId={project.id} closed={project.status === 'COMPLETED' || project.status === 'ARCHIVED'} />}
    </div>
  );
}

function useTeamRefresh(projectId: number) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: qk.project(projectId) });
    qc.invalidateQueries({ queryKey: qk.members(projectId) });
    qc.invalidateQueries({ queryKey: qk.analytics(projectId) });
    qc.invalidateQueries({ queryKey: qk.projects() });
    qc.invalidateQueries({ queryKey: qk.ledProjects });
    qc.invalidateQueries({ queryKey: qk.dashboard });
  };
}

function MembersCard() {
  const { project, canManage, user } = useProject();
  const toast = useToast();
  const refresh = useTeamRefresh(project.id);
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.members(project.id), queryFn: () => teamApi.members(project.id) });
  const [removing, setRemoving] = useState<Member | null>(null);
  const [transferTo, setTransferTo] = useState<{ m: Member; via: 'role' | 'transfer' } | null>(null);

  const remove = useMutation({
    mutationFn: (m: Member) => teamApi.remove(project.id, m.user.id),
    onSuccess: (_, m) => {
      toast.success(`${m.user.name} was removed from the project`);
      setRemoving(null);
      refresh();
    },
    onError: (err) => toast.error('Could not remove the member', errorMessage(err)),
  });
  const roleChange = useMutation({
    mutationFn: ({ m, role }: { m: Member; role: ProjectRole }) => teamApi.setRole(project.id, m.user.id, role),
    onSuccess: (res) => {
      toast.success(res.message ?? 'Role updated');
      refresh();
    },
    onError: (err) => toast.error('Could not change the role', errorMessage(err)),
  });
  const transfer = useMutation({
    // Both endpoints transfer leadership; the role endpoint is used from the role selector.
    mutationFn: ({ m, via }: { m: Member; via: 'role' | 'transfer' }) => (via === 'role' ? teamApi.setRole(project.id, m.user.id, 'LEADER') : teamApi.transfer(project.id, m.user.id)),
    onSuccess: (_, { m }) => {
      toast.success(`${m.user.name} now leads the project`);
      setTransferTo(null);
      refresh();
    },
    onError: (err) => toast.error('Could not transfer leadership', errorMessage(err)),
  });

  return (
    <Card>
      <CardHeader title="Members" description={canManage ? 'Change roles, transfer leadership or remove members.' : 'Everyone working on this project.'} />
      {isPending ? (
        <SkeletonRows className="px-5 pb-5" rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {data.map((m) => {
            const isLeader = m.projectRole === 'LEADER';
            const self = m.user.id === user.id;
            return (
              <li key={m.user.id} className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 gap-3">
                  <Avatar id={m.user.id} name={m.user.name} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={self ? '/profile' : `/users/${m.user.id}`} className="text-sm font-medium hover:text-brand-200">
                        {m.user.name}
                        {self && <span className="text-ink-3"> (you)</span>}
                      </Link>
                      {isLeader ? <Badge tone="brand" icon={<Crown className="size-3" />}>Leader</Badge> : <Badge>Member</Badge>}
                      {m.user.availability && <span className="text-xs text-ink-3">{AVAILABILITY_LABEL[m.user.availability]}</span>}
                    </div>
                    {m.user.bio && <p className="mt-1 line-clamp-1 text-[13px] text-ink-3">{m.user.bio}</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.user.skills.slice(0, 6).map((s) => (
                        <SkillChip key={s.skill.id} name={s.skill.name} level={s.proficiency} />
                      ))}
                      {m.user.skills.length === 0 && <span className="text-xs text-ink-3">No skills listed</span>}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 md:pl-4">
                  <span className="mr-2 hidden text-xs text-ink-3 lg:inline">Joined {formatDate(m.joinedAt)}</span>
                  {canManage && !isLeader && (
                    <>
                      <Select
                        aria-label={`Project role of ${m.user.name}`}
                        className="h-8 w-32 text-[13px]"
                        value={m.projectRole}
                        onChange={(e) => {
                          if (e.target.value === 'LEADER') setTransferTo({ m, via: 'role' });
                          else roleChange.mutate({ m, role: e.target.value as ProjectRole });
                        }}
                      >
                        <option value="MEMBER">Member</option>
                        <option value="LEADER">Leader</option>
                      </Select>
                      <Button size="sm" variant="secondary" icon={<Crown className="size-3.5" />} onClick={() => setTransferTo({ m, via: 'transfer' })}>
                        Make leader
                      </Button>
                      <Button size="sm" variant="ghost" icon={<UserMinus className="size-3.5" />} onClick={() => setRemoving(m)} aria-label={`Remove ${m.user.name}`}>
                        <span className="hidden sm:inline">Remove</span>
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing)}
        loading={remove.isPending}
        danger
        title={`Remove ${removing?.user.name}?`}
        description="They lose access to the project. Tasks assigned to them become unassigned."
        confirmLabel="Remove member"
      />
      <ConfirmDialog
        open={!!transferTo}
        onClose={() => setTransferTo(null)}
        onConfirm={() => transferTo && transfer.mutate(transferTo)}
        loading={transfer.isPending}
        title={`Make ${transferTo?.m.user.name} the project leader?`}
        description="A project has exactly one leader. The current leader becomes a regular member and loses leader-only actions, unless they are an admin."
        confirmLabel="Transfer leadership"
      />
    </Card>
  );
}

function InvitationsCard({ projectId, closed }: { projectId: number; closed: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [status, setStatus] = useState<InvitationStatus | ''>('PENDING');
  const [page, setPage] = useState(1);
  const [params, setParams] = useSearchParams();
  // the dashboard's "Find people" link opens the invite dialog directly
  const [inviting, setInvitingState] = useState(() => params.get('invite') === '1');
  const setInviting = (v: boolean) => {
    setInvitingState(v);
    if (!v && params.has('invite')) setParams((p) => (p.delete('invite'), p), { replace: true });
  };
  const query = { page, limit: 10, status: status || undefined };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.projectInvitations(projectId, query), queryFn: () => teamApi.projectInvitations(projectId, query), placeholderData: keepPreviousData });

  const cancel = useMutation({
    mutationFn: (invitationId: number) => teamApi.cancelInvitation(projectId, invitationId),
    onSuccess: () => {
      toast.success('Invitation cancelled');
      qc.invalidateQueries({ queryKey: ['project', projectId, 'invitations'] });
      qc.invalidateQueries({ queryKey: qk.ledProjects });
    },
    onError: (err) => toast.error('Could not cancel the invitation', errorMessage(err)),
  });

  return (
    <Card>
      <CardHeader
        title="Invitations"
        description="People you invited to this project."
        action={
          <Button size="sm" icon={<MailPlus className="size-4" />} onClick={() => setInviting(true)} disabled={closed}>
            Invite people
          </Button>
        }
      />
      <div className="px-5 pb-3">
        {closed && <Callout tone="warn" className="mb-3">This project is completed or archived, so it cannot receive new invitations.</Callout>}
        <Segmented
          label="Invitation status"
          value={status || 'ALL'}
          onChange={(v) => {
            setStatus(v === 'ALL' ? '' : (v as InvitationStatus));
            setPage(1);
          }}
          options={[{ value: 'ALL', label: 'All' }, ...(['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'] as const).map((s) => ({ value: s, label: INVITATION_STATUS_LABEL[s] }))]}
        />
      </div>
      {isPending ? (
        <SkeletonRows className="px-5 pb-5" rows={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.invitations.length === 0 ? (
        <EmptyState icon={<MailPlus className="size-5" />} title="No invitations here" description="Invite people whose skills match what the project needs." />
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {data.invitations.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <Avatar id={inv.receiver.id} name={inv.receiver.name} size="sm" />
              <div className="min-w-0 flex-1">
                <Link to={`/users/${inv.receiver.id}`} className="text-sm font-medium hover:text-brand-200">
                  {inv.receiver.name}
                </Link>
                <p className="truncate text-xs text-ink-3">
                  Sent {timeAgo(inv.createdAt)} by {inv.sender.name}
                  {inv.message && ` · “${inv.message}”`}
                </p>
              </div>
              <InvitationStatusBadge status={inv.status} />
              {inv.status === 'PENDING' && (
                <Button size="sm" variant="ghost" icon={<X className="size-3.5" />} loading={cancel.isPending && cancel.variables === inv.id} onClick={() => cancel.mutate(inv.id)}>
                  Cancel
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="px-5 pb-4">
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </div>
      <InviteDialog open={inviting} onClose={() => setInviting(false)} projectId={projectId} />
    </Card>
  );
}

function InviteDialog({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId: number }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [mode, setMode] = useState<'suggested' | 'search'>('suggested');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [invited, setInvited] = useState<number[]>([]);
  const q = useDebounced(search.trim());
  const candidates = useQuery({ queryKey: qk.candidates(projectId, { limit: 20 }), queryFn: () => projectsApi.candidates(projectId, { limit: 20 }), enabled: open && mode === 'suggested' });
  const people = useQuery({ queryKey: qk.people({ search: q, limit: 20 }), queryFn: () => usersApi.list({ search: q || undefined, limit: 20 }), enabled: open && mode === 'search' });
  const members = useQuery({ queryKey: qk.members(projectId), queryFn: () => teamApi.members(projectId), enabled: open });
  const memberIds = new Set(members.data?.map((m) => m.user.id));

  const invite = useMutation({
    mutationFn: (receiverId: number) => teamApi.invite(projectId, { receiverId, message: message.trim() || undefined }),
    onSuccess: (inv) => {
      setInvited((ids) => [...ids, inv.receiver.id]);
      toast.success(`Invitation sent to ${inv.receiver.name}`);
      qc.invalidateQueries({ queryKey: ['project', projectId, 'invitations'] });
      qc.invalidateQueries({ queryKey: qk.ledProjects });
    },
    onError: (err) => toast.error('Could not send the invitation', errorMessage(err)),
  });

  const rows =
    mode === 'suggested'
      ? (candidates.data?.candidates ?? []).map((c) => ({ id: c.id, name: c.name, sub: c.availability ? AVAILABILITY_LABEL[c.availability] : null, skills: c.skills, match: c.match }))
      : (people.data?.members ?? []).filter((u) => !memberIds.has(u.id)).map((u) => ({ id: u.id, name: u.name, sub: u.availability ? AVAILABILITY_LABEL[u.availability] : null, skills: u.skills, match: undefined }));
  const loading = mode === 'suggested' ? candidates.isPending : people.isPending;
  const err = mode === 'suggested' ? candidates.error : people.error;

  return (
    <Dialog open={open} onClose={onClose} size="lg" title="Invite people" description="Suggested people have at least one of the required skills, ranked by match.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Find people" value={mode} onChange={setMode} options={[{ value: 'suggested', label: 'Suggested' }, { value: 'search', label: 'Search everyone' }]} />
          {mode === 'search' && (
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
              <input autoFocus type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or bio" aria-label="Search people" className="field h-9 pl-9" />
            </div>
          )}
        </div>
        <Field label="Message (optional)" hint="Sent with every invitation from this dialog. Up to 300 characters.">
          {(p) => <Textarea {...p} rows={2} maxLength={300} className="min-h-0" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Why you would like them on the team" />}
        </Field>
        <div className="max-h-[45vh] overflow-y-auto rounded-lg border border-line">
          {loading ? (
            <div className="p-8 text-center">
              <Spinner />
            </div>
          ) : err ? (
            <ErrorState error={err} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={mode === 'suggested' ? <Sparkles className="size-5" /> : <Users className="size-5" />}
              title={mode === 'suggested' ? 'No suggestions yet' : 'Nobody found'}
              description={mode === 'suggested' ? 'Add required skills to the project, or search everyone instead.' : 'Try another name.'}
            />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar id={r.id} name={r.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{r.name}</span>
                      {r.match && <MatchPill score={r.match.score} explanation={r.match.explanation} />}
                      {r.sub && <span className="text-xs text-ink-3">{r.sub}</span>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-3">{r.match ? r.match.explanation : r.skills.map((s) => s.skill.name).join(', ') || 'No skills listed'}</p>
                  </div>
                  <Button size="sm" variant={invited.includes(r.id) ? 'ghost' : 'secondary'} disabled={invited.includes(r.id)} loading={invite.isPending && invite.variables === r.id} onClick={() => invite.mutate(r.id)}>
                    {invited.includes(r.id) ? 'Invited' : 'Invite'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}

function JoinRequestsCard() {
  const { project } = useProject();
  const toast = useToast();
  const qc = useQueryClient();
  const refresh = useTeamRefresh(project.id);
  const [status, setStatus] = useState<InvitationStatus | ''>('PENDING');
  const [page, setPage] = useState(1);
  const query = { status: status || undefined, page, limit: 10 };
  const { data, isPending, error, refetch } = useQuery({
    queryKey: qk.joinRequests(project.id, query),
    queryFn: () => joinRequestsApi.forProject(project.id, query),
    placeholderData: keepPreviousData,
  });

  const answer = useMutation({
    mutationFn: ({ id, accept }: { id: number; accept: boolean }) => (accept ? joinRequestsApi.accept(project.id, id) : joinRequestsApi.reject(project.id, id)),
    onSuccess: (r, { accept }) => {
      toast.success(accept ? `${r.user.name} joined the team` : 'Request declined');
      qc.invalidateQueries({ queryKey: qk.joinRequests(project.id) });
      qc.invalidateQueries({ queryKey: qk.recommendations });
      refresh();
    },
    onError: (err) => toast.error('Could not answer the request', errorMessage(err)),
  });

  const pendingCount = status === 'PENDING' ? data?.pagination.total : undefined;

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <UserPlus className="size-4 text-violet-400" /> Join requests
            {!!pendingCount && <span className="rounded-full bg-violet-500/15 px-2 text-xs leading-5 font-semibold text-violet-300 tabular-nums">{pendingCount}</span>}
          </span>
        }
        description="People who asked to join, with their skill match."
      />
      <div className="px-5 pb-3">
        <Segmented
          label="Request status"
          value={status || 'ALL'}
          onChange={(v) => {
            setStatus(v === 'ALL' ? '' : (v as InvitationStatus));
            setPage(1);
          }}
          options={[{ value: 'PENDING', label: 'Pending' }, { value: 'ACCEPTED', label: 'Accepted' }, { value: 'REJECTED', label: 'Declined' }, { value: 'ALL', label: 'All' }]}
        />
      </div>
      {isPending ? (
        <SkeletonRows className="px-5 pb-5" rows={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.requests.length === 0 ? (
        <EmptyState icon={<UserPlus className="size-5" />} title={status === 'PENDING' ? 'No requests waiting' : 'No requests here'} description="Requests from members appear here." />
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {data.requests.map((r) => {
            const matched = new Set(r.match?.matched ?? []);
            const busy = answer.isPending && answer.variables?.id === r.id;
            return (
              <li key={r.id} className="flex animate-fade-in flex-wrap items-start gap-3 px-5 py-3.5">
                <Avatar id={r.user.id} name={r.user.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/users/${r.user.id}`} className="text-sm font-medium hover:text-brand-200">
                      {r.user.name}
                    </Link>
                    {r.match && r.match.totalRequired > 0 && <MatchPill score={r.match.score} explanation={r.match.explanation} />}
                    <span className="text-xs text-ink-3">{timeAgo(r.createdAt)}</span>
                  </div>
                  {r.message && <p className="mt-1 text-[13px] text-ink-2">“{r.message}”</p>}
                  {r.user.skills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {r.user.skills.slice(0, 6).map((s) => (
                        <SkillChip key={s.skill.id} name={s.skill.name} level={s.proficiency} highlight={matched.has(s.skill.name) ? 'matched' : undefined} />
                      ))}
                    </div>
                  )}
                </div>
                {r.status === 'PENDING' ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" icon={<X className="size-3.5" />} disabled={busy} onClick={() => answer.mutate({ id: r.id, accept: false })}>
                      Decline
                    </Button>
                    <Button size="sm" icon={<Check className="size-3.5" />} loading={busy && answer.variables?.accept} disabled={busy} onClick={() => answer.mutate({ id: r.id, accept: true })}>
                      Accept
                    </Button>
                  </div>
                ) : (
                  <InvitationStatusBadge status={r.status} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="px-5 pb-4">
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </div>
    </Card>
  );
}
