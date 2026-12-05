import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlarmClock, AtSign, CheckSquare, Mail, MailCheck, MessageCircle, MessageSquare, RefreshCw, UserCheck, UserMinus, UserPlus, Crown } from 'lucide-react';
import { notificationsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import type { NotificationType } from '@/lib/types';

export const NOTIFICATION_ICON: Record<NotificationType, typeof Mail> = {
  INVITATION: Mail,
  INVITATION_RESPONSE: MailCheck,
  TASK_ASSIGNED: CheckSquare,
  TASK_UPDATED: RefreshCw,
  MESSAGE: MessageSquare,
  MEMBER_REMOVED: UserMinus,
  ROLE_CHANGED: Crown,
  TASK_DEADLINE: AlarmClock,
  JOIN_REQUEST: UserPlus,
  JOIN_REQUEST_RESPONSE: UserCheck,
  MENTION: AtSign,
  TASK_COMMENT: MessageCircle,
};

export const NOTIFICATION_TONE: Record<NotificationType, string> = {
  INVITATION: 'bg-brand-500/15 text-brand-200',
  INVITATION_RESPONSE: 'bg-ok/12 text-ok',
  TASK_ASSIGNED: 'bg-info/12 text-info',
  TASK_UPDATED: 'bg-info/12 text-info',
  MESSAGE: 'bg-brand-500/15 text-brand-200',
  MEMBER_REMOVED: 'bg-danger/12 text-danger',
  ROLE_CHANGED: 'bg-warn/12 text-warn',
  TASK_DEADLINE: 'bg-warn/12 text-warn',
  JOIN_REQUEST: 'bg-violet-500/15 text-violet-300',
  JOIN_REQUEST_RESPONSE: 'bg-ok/12 text-ok',
  MENTION: 'bg-violet-500/15 text-violet-300',
  TASK_COMMENT: 'bg-info/12 text-info',
};

export function useNotificationActions() {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: qk.notifications() });
    qc.invalidateQueries({ queryKey: qk.dashboard });
  };
  const markRead = useMutation({ mutationFn: (id: number) => notificationsApi.read(id), onSuccess: refresh });
  const markAll = useMutation({ mutationFn: () => notificationsApi.readAll(), onSuccess: refresh });
  return { markRead, markAll };
}
