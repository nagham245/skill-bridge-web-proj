import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { SOCKET_URL } from '@/api/client';
import { qk } from '@/api/keys';
import { useAuth } from './AuthContext';
import { useToast } from '@/components/ui/Toast';
import type { Message, Notification, Task } from '@/lib/types';

type Status = 'connecting' | 'connected' | 'disconnected';
interface SocketState {
  socket: Socket | null;
  status: Status;
}
const SocketContext = createContext<SocketState>({ socket: null, status: 'disconnected' });

/** Opens one Socket.IO connection per signed-in session and routes live notifications into the cache. */
export function SocketProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [state, setState] = useState<SocketState>({ socket: null, status: 'disconnected' });
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const navRef = useRef(navigate);
  navRef.current = navigate;

  useEffect(() => {
    if (!user) return;
    const socket = io(SOCKET_URL, { withCredentials: true, transports: ['websocket', 'polling'] });
    setState({ socket, status: 'connecting' });
    socket.on('connect', () => setState({ socket, status: 'connected' }));
    socket.on('disconnect', () => setState({ socket, status: 'disconnected' }));
    socket.on('connect_error', () => setState({ socket, status: 'disconnected' }));

    socket.on('notification:new', (n: Notification) => {
      qc.invalidateQueries({ queryKey: qk.notifications() });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      if (n.type === 'INVITATION' || n.type === 'INVITATION_RESPONSE') {
        qc.invalidateQueries({ queryKey: qk.invitations() });
        qc.invalidateQueries({ queryKey: qk.projects() });
      }
      if (n.type === 'TASK_ASSIGNED' || n.type === 'TASK_UPDATED' || n.type === 'TASK_DEADLINE') qc.invalidateQueries({ queryKey: qk.myTasks() });
      if (n.type === 'JOIN_REQUEST') {
        qc.invalidateQueries({ queryKey: ['project'] });
        qc.invalidateQueries({ queryKey: qk.recommendations });
      }
      if (n.type === 'JOIN_REQUEST_RESPONSE') {
        qc.invalidateQueries({ queryKey: qk.myJoinRequests });
        qc.invalidateQueries({ queryKey: qk.recommendations });
      }
      if (n.type === 'MEMBER_REMOVED' || n.type === 'ROLE_CHANGED' || n.type === 'JOIN_REQUEST_RESPONSE') {
        qc.invalidateQueries({ queryKey: qk.projects() });
        qc.invalidateQueries({ queryKey: ['project'] });
        qc.invalidateQueries({ queryKey: qk.ledProjects });
      }
      // Chat notifications are noise while the user is reading that chat.
      if (n.type === 'MESSAGE' && n.link && window.location.pathname === n.link) return;
      toastRef.current.info(n.message);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setState({ socket: null, status: 'disconnected' });
    };
  }, [user?.id, qc]); // eslint-disable-line react-hooks/exhaustive-deps

  return <SocketContext.Provider value={state}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);

// Several components may need the same project room (project page + chat): count joins
// so the room is only left when the last one unmounts.
const roomCounts = new WeakMap<Socket, Map<number, number>>();
const counts = (socket: Socket) => {
  let m = roomCounts.get(socket);
  if (!m) roomCounts.set(socket, (m = new Map()));
  return m;
};

interface ProjectRoomHandlers {
  onMessage?: (m: Message) => void;
}

/**
 * Joins a project's room while mounted and keeps that project's cached tasks, team and
 * chat in sync with the server's events.
 */
export function useProjectRoom(projectId: number | undefined, enabled: boolean, handlers: ProjectRoomHandlers = {}) {
  const { socket, status } = useSocket();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [joined, setJoined] = useState(false);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!socket || !projectId || !enabled || status !== 'connected') {
      setJoined(false);
      return;
    }
    const rooms = counts(socket);
    rooms.set(projectId, (rooms.get(projectId) ?? 0) + 1);
    socket.emit('project:join', projectId, (res: { ok: boolean }) => setJoined(!!res?.ok));

    const onTask = (task: Task) => {
      if (task.projectId !== projectId) return;
      qc.setQueryData(qk.task(projectId, task.id), task);
      qc.invalidateQueries({ queryKey: qk.tasks(projectId) });
      qc.invalidateQueries({ queryKey: qk.analytics(projectId) });
      qc.invalidateQueries({ queryKey: qk.myTasks() });
    };
    const onTaskDeleted = () => {
      qc.invalidateQueries({ queryKey: qk.tasks(projectId) });
      qc.invalidateQueries({ queryKey: qk.analytics(projectId) });
      qc.invalidateQueries({ queryKey: qk.myTasks() });
    };
    const onTeamChange = (payload: { userId?: number }) => {
      qc.invalidateQueries({ queryKey: qk.project(projectId) });
      qc.invalidateQueries({ queryKey: qk.members(projectId) });
      if (payload?.userId && payload.userId === user?.id) qc.invalidateQueries({ queryKey: qk.projects() });
    };
    const onComment = (c: { taskId: number }) => qc.invalidateQueries({ queryKey: qk.comments(projectId, c.taskId) });
    const onMessage = (m: Message) => {
      if (m.projectId === projectId) handlersRef.current.onMessage?.(m);
    };

    socket.on('task:created', onTask);
    socket.on('task:updated', onTask);
    socket.on('task:deleted', onTaskDeleted);
    socket.on('member:removed', onTeamChange);
    socket.on('project:leader-changed', onTeamChange);
    socket.on('member:added', onTeamChange);
    socket.on('task:comment', onComment);
    socket.on('task:comment-deleted', onComment);
    socket.on('message:new', onMessage);
    return () => {
      const left = (rooms.get(projectId) ?? 1) - 1;
      if (left <= 0) {
        rooms.delete(projectId);
        socket.emit('project:leave', projectId);
      } else rooms.set(projectId, left);
      socket.off('task:created', onTask);
      socket.off('task:updated', onTask);
      socket.off('task:deleted', onTaskDeleted);
      socket.off('member:removed', onTeamChange);
      socket.off('project:leader-changed', onTeamChange);
      socket.off('member:added', onTeamChange);
      socket.off('task:comment', onComment);
      socket.off('task:comment-deleted', onComment);
      socket.off('message:new', onMessage);
      setJoined(false);
    };
  }, [socket, status, projectId, enabled, qc, user?.id]);

  return { joined, status };
}
