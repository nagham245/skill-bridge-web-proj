import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, UserPlus, X } from 'lucide-react';
import { joinRequestsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Textarea } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import type { InvitationStatus } from '@/lib/types';

interface Props {
  projectId: number;
  projectTitle: string;
  status: InvitationStatus | null | undefined;
  requestId?: number | null;
  size?: 'sm' | 'md';
  /** Shows "Withdraw" next to a pending request. */
  allowWithdraw?: boolean;
}

/** "Ask to join" for a public project, with the current request status once sent. */
export function JoinRequestButton({ projectId, projectTitle, status, requestId, size = 'md', allowWithdraw }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = () => {
    qc.invalidateQueries({ queryKey: qk.project(projectId) });
    qc.invalidateQueries({ queryKey: qk.recommendations });
    qc.invalidateQueries({ queryKey: qk.myJoinRequests });
  };

  const send = useMutation({
    mutationFn: () => joinRequestsApi.create(projectId, message.trim() || undefined),
    onSuccess: () => {
      toast.success('Request sent', 'The project leader will review it.');
      setOpen(false);
      setMessage('');
      refresh();
    },
    onError: (err) => toast.error('Could not send the request', errorMessage(err)),
  });

  const withdraw = useMutation({
    mutationFn: () => joinRequestsApi.cancel(requestId!),
    onSuccess: () => {
      toast.success('Request withdrawn');
      refresh();
    },
    onError: (err) => toast.error('Could not withdraw the request', errorMessage(err)),
  });

  if (status === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-2">
        <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-warn/30 bg-warn/10 px-3 text-[13px] font-medium text-warn-soft">
          <Clock className="size-3.5" aria-hidden /> Request sent
        </span>
        {allowWithdraw && requestId && (
          <Button variant="ghost" size="sm" icon={<X className="size-3.5" />} loading={withdraw.isPending} onClick={() => withdraw.mutate()}>
            Withdraw
          </Button>
        )}
      </span>
    );
  }
  if (status === 'ACCEPTED') {
    return (
      <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ok/30 bg-ok/10 px-3 text-[13px] font-medium text-ok-soft">
        <Check className="size-3.5" aria-hidden /> Accepted
      </span>
    );
  }

  return (
    <>
      <Button size={size === 'sm' ? 'sm' : 'md'} icon={<UserPlus className="size-4" />} onClick={() => setOpen(true)}>
        {status === 'REJECTED' ? 'Ask again' : 'Ask to join'}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title="Ask to join"
        description={projectTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={send.isPending}>
              Cancel
            </Button>
            <Button onClick={() => send.mutate()} loading={send.isPending} icon={<UserPlus className="size-4" />}>
              Send request
            </Button>
          </>
        }
      >
        <Field label="Message to the leader" hint="Optional. Say what you can help with.">
          {(props) => <Textarea {...props} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} rows={3} placeholder="I can help with…" data-autofocus />}
        </Field>
      </Dialog>
    </>
  );
}
