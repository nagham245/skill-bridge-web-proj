import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Mail, UserPlus, X } from 'lucide-react';
import { invitationsApi, joinRequestsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { Card, CardHeader, PageHeader, Pagination, Segmented } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { Badge, InvitationStatusBadge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import { formatDate, timeAgo } from '@/lib/format';
import { INVITATION_STATUS_LABEL } from '@/lib/labels';
import type { Invitation, InvitationStatus } from '@/lib/types';

export default function InvitationsPage() {
  const [status, setStatus] = useState<InvitationStatus | 'ALL'>('PENDING');
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const query = { page, limit: 10, status: status === 'ALL' ? undefined : status };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.invitations(query), queryFn: () => invitationsApi.mine(query), placeholderData: keepPreviousData });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: qk.invitations() });
    qc.invalidateQueries({ queryKey: qk.dashboard });
    qc.invalidateQueries({ queryKey: qk.projects() });
  };
  const accept = useMutation({
    mutationFn: (inv: Invitation) => invitationsApi.accept(inv.id),
    onSuccess: (_, inv) => {
      refresh();
      qc.invalidateQueries({ queryKey: ['project', inv.project.id] });
      toast.success(`You joined ${inv.project.title}`);
      navigate(`/projects/${inv.project.id}`);
    },
    onError: (err) => toast.error('Could not accept the invitation', errorMessage(err)),
  });
  const reject = useMutation({
    mutationFn: (inv: Invitation) => invitationsApi.reject(inv.id),
    onSuccess: () => {
      refresh();
      toast.info('Invitation declined');
    },
    onError: (err) => toast.error('Could not decline the invitation', errorMessage(err)),
  });

  return (
    <>
      <PageHeader title="Invitations" />
      <div className="mb-4">
        <Segmented
          label="Invitation status"
          value={status}
          onChange={(v) => (setStatus(v), setPage(1))}
          options={[{ value: 'PENDING' as const, label: 'Pending' }, ...(['ACCEPTED', 'REJECTED', 'CANCELLED'] as const).map((s) => ({ value: s, label: INVITATION_STATUS_LABEL[s] })), { value: 'ALL' as const, label: 'All' }]}
        />
      </div>
      <Card>
        {isPending ? (
          <SkeletonRows className="p-4" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.invitations.length === 0 ? (
          <EmptyState icon={<Mail className="size-5" />} title={status === 'PENDING' ? 'No pending invitations' : 'Nothing here'} description="Keep your skills up to date so leaders can find you." action={<Link to="/profile/edit" className="text-sm font-medium text-brand-300">Update my skills</Link>} />
        ) : (
          <ul className="divide-y divide-line">
            {data.invitations.map((inv) => (
              <li key={inv.id} className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 gap-3">
                  <Avatar id={inv.sender.id} name={inv.sender.name} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm">
                      <Link to={`/users/${inv.sender.id}`} className="font-medium hover:text-brand-200">
                        {inv.sender.name}
                      </Link>{' '}
                      <span className="text-ink-3">invited you to</span>{' '}
                      <Link to={`/projects/${inv.project.id}`} className="font-medium hover:text-brand-200">
                        {inv.project.title}
                      </Link>
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-3">
                      {inv.project.category && <Badge>{inv.project.category}</Badge>}
                      <span title={formatDate(inv.createdAt)}>{timeAgo(inv.createdAt)}</span>
                      {inv.respondedAt && <span>· answered {timeAgo(inv.respondedAt)}</span>}
                    </div>
                    {inv.message && <p className="mt-2 rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-[13px] text-ink-2">“{inv.message}”</p>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {inv.status === 'PENDING' ? (
                    <>
                      <Button variant="ghost" icon={<X className="size-4" />} loading={reject.isPending && reject.variables?.id === inv.id} disabled={accept.isPending} onClick={() => reject.mutate(inv)}>
                        Decline
                      </Button>
                      <Button icon={<Check className="size-4" />} loading={accept.isPending && accept.variables?.id === inv.id} disabled={reject.isPending} onClick={() => accept.mutate(inv)}>
                        Accept
                      </Button>
                    </>
                  ) : (
                    <InvitationStatusBadge status={inv.status} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Pagination pagination={data?.pagination} onPage={setPage} />
      <MyJoinRequests />
    </>
  );
}

/** Requests the user sent to join public projects, with their status. */
function MyJoinRequests() {
  const qc = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useQuery({
    queryKey: [...qk.myJoinRequests, page],
    queryFn: () => joinRequestsApi.mine({ page, limit: 10 }),
    placeholderData: keepPreviousData,
  });
  const withdraw = useMutation({
    mutationFn: (id: number) => joinRequestsApi.cancel(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.myJoinRequests });
      qc.invalidateQueries({ queryKey: qk.recommendations });
      toast.info('Request withdrawn');
    },
    onError: (err) => toast.error('Could not withdraw the request', errorMessage(err)),
  });

  return (
    <Card className="mt-8">
      <CardHeader title="My join requests" description="Projects you asked to join." />
      {isPending ? (
        <SkeletonRows className="p-4" rows={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.requests.length === 0 ? (
        <EmptyState icon={<UserPlus className="size-5" />} title="No requests yet" description="Find a project you like and ask to join." action={<Link to="/projects" className="text-sm font-medium text-brand-300">Explore projects</Link>} />
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {data.requests.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <Link to={`/projects/${r.project.id}`} className="text-sm font-medium hover:text-brand-200">
                  {r.project.title}
                </Link>
                <p className="text-xs text-ink-3">
                  Sent {timeAgo(r.createdAt)}
                  {r.respondedAt && ` · answered ${timeAgo(r.respondedAt)}`}
                </p>
              </div>
              <InvitationStatusBadge status={r.status} />
              {r.status === 'PENDING' && (
                <Button size="sm" variant="ghost" icon={<X className="size-3.5" />} loading={withdraw.isPending && withdraw.variables === r.id} onClick={() => withdraw.mutate(r.id)}>
                  Withdraw
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="px-5 pb-4">
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </div>
    </Card>
  );
}
