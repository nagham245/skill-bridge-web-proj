// Every backend endpoint the frontend uses, grouped by resource.
// Paths and parameters follow docs/API.md and the OpenAPI document exactly.
import { api, request } from './client';
import type {
  AdminUser,
  Attachment,
  Availability,
  Candidate,
  Invitation,
  JoinRequest,
  Recommendations,
  SearchResults,
  TaskComment,
  InvitationStatus,
  LedProjectsAnalytics,
  Member,
  MemberBasic,
  Message,
  MyDashboard,
  MyTask,
  Notification,
  OwnUser,
  Pagination,
  PlatformStats,
  Proficiency,
  Project,
  ProjectAnalytics,
  ProjectDetail,
  ProjectRole,
  ProjectStatus,
  PublicUser,
  Role,
  SessionUser,
  Skill,
  Task,
  TaskPriority,
  TaskStatus,
  Visibility,
} from '@/lib/types';

type Paged<K extends string, T> = { [key in K]: T[] } & { pagination: Pagination };

const paged = async <K extends string, T>(key: K, promise: Promise<{ data: unknown; pagination?: unknown }>) => {
  const res = await promise;
  return { [key]: (res.data as Record<K, T[]>)[key], pagination: res.pagination as Pagination } as Paged<K, T>;
};

// ---------- auth ----------
export const authApi = {
  me: () => request<{ user: SessionUser }>('GET', '/auth/me', { skipAuthRedirect: true }).then((r) => r.data.user),
  /** Current session or null when signed out (always 200, so no console error for visitors). */
  session: () => request<{ user: SessionUser | null }>('GET', '/auth/session', { skipAuthRedirect: true }).then((r) => r.data.user),
  login: (body: { email: string; password: string }) => api.post<{ user: SessionUser }>('/auth/login', body).then((r) => r.data.user),
  register: (body: { name: string; email: string; password: string; role: 'MEMBER' | 'LEADER' }) =>
    api.post<{ user: SessionUser }>('/auth/register', body).then((r) => r.data.user),
  logout: () => api.post('/auth/logout'),
};

// ---------- users & skills ----------
export interface ProfileUpdate {
  name?: string;
  bio?: string | null;
  availability?: Availability | null;
  interests?: string[];
}
export interface MyTasksQuery {
  page?: number;
  limit?: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: number;
  search?: string;
  overdue?: 'true' | 'false';
  sort?: 'deadline' | 'newest' | 'priority';
}
export interface PeopleQuery {
  page?: number;
  limit?: number;
  search?: string;
  skills?: string;
  availability?: Availability;
  interest?: string;
}

export const usersApi = {
  me: () => api.get<{ user: OwnUser }>('/users/me').then((r) => r.data.user),
  update: (body: ProfileUpdate) => api.patch<{ user: OwnUser }>('/users/me', body).then((r) => r.data.user),
  myTasks: (q: MyTasksQuery) => paged<'tasks', MyTask>('tasks', api.get('/users/me/tasks', { ...q })),
  setSkill: (skillId: number, proficiency: Proficiency) => api.put(`/users/me/skills/${skillId}`, { proficiency }),
  removeSkill: (skillId: number) => api.del(`/users/me/skills/${skillId}`),
  list: (q: PeopleQuery) => paged<'members', PublicUser>('members', api.get('/users', { ...q })),
  get: (id: number) => api.get<{ user: PublicUser }>(`/users/${id}`).then((r) => r.data.user),
  recommendations: () => api.get<Recommendations>('/users/me/recommendations').then((r) => r.data),
};

export const skillsApi = {
  list: (q: { category?: string; search?: string } = {}) => api.get<{ skills: Skill[] }>('/skills', q).then((r) => r.data.skills),
  create: (body: { name: string; category?: string }) => api.post<{ skill: Skill }>('/skills', body).then((r) => r.data.skill),
};

// ---------- projects ----------
export interface ProjectsQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  status?: ProjectStatus;
  skills?: string;
  mine?: 'true' | 'false';
}
export interface ProjectInput {
  title: string;
  description: string;
  category?: string | null;
  visibility?: Visibility;
  status?: ProjectStatus;
  skills?: { skillId: number; requiredLevel: Proficiency }[];
}

export const projectsApi = {
  list: (q: ProjectsQuery) => paged<'projects', Project>('projects', api.get('/projects', { ...q })),
  get: (id: number) => api.get<{ project: ProjectDetail }>(`/projects/${id}`).then((r) => r.data.project),
  create: (body: ProjectInput) => api.post<{ project: Project }>('/projects', body).then((r) => r.data.project),
  update: (id: number, body: Partial<ProjectInput>) => api.patch<{ project: Project }>(`/projects/${id}`, body).then((r) => r.data.project),
  remove: (id: number) => api.del(`/projects/${id}`),
  candidates: (id: number, q: { page?: number; limit?: number; minScore?: number }) =>
    paged<'candidates', Candidate>('candidates', api.get(`/projects/${id}/candidates`, { ...q })),
  analytics: (id: number) => api.get<ProjectAnalytics>(`/projects/${id}/analytics`).then((r) => r.data),
};

// ---------- team & invitations ----------
export const teamApi = {
  members: (id: number) => api.get<{ members: Member[] }>(`/projects/${id}/members`).then((r) => r.data.members),
  remove: (id: number, userId: number) => api.del(`/projects/${id}/members/${userId}`),
  setRole: (id: number, userId: number, projectRole: ProjectRole) =>
    api.patch<{ members?: MemberBasic[]; member?: MemberBasic }>(`/projects/${id}/members/${userId}/role`, { projectRole }),
  transfer: (id: number, userId: number) => api.post<{ members: MemberBasic[] }>(`/projects/${id}/transfer-leadership`, { userId }),
  projectInvitations: (id: number, q: { page?: number; limit?: number; status?: InvitationStatus }) =>
    paged<'invitations', Invitation>('invitations', api.get(`/projects/${id}/invitations`, { ...q })),
  invite: (id: number, body: { receiverId: number; message?: string }) =>
    api.post<{ invitation: Invitation }>(`/projects/${id}/invitations`, body).then((r) => r.data.invitation),
  cancelInvitation: (id: number, invitationId: number) => api.del(`/projects/${id}/invitations/${invitationId}`),
};

export const invitationsApi = {
  mine: (q: { page?: number; limit?: number; status?: InvitationStatus }) =>
    paged<'invitations', Invitation>('invitations', api.get('/invitations', { ...q })),
  accept: (id: number) => api.post<{ invitation: Invitation }>(`/invitations/${id}/accept`),
  reject: (id: number) => api.post<{ invitation: Invitation }>(`/invitations/${id}/reject`),
};

// ---------- join requests ----------
export const joinRequestsApi = {
  create: (projectId: number, message?: string) =>
    api.post<{ request: JoinRequest }>(`/projects/${projectId}/join-requests`, message ? { message } : {}).then((r) => r.data.request),
  forProject: (projectId: number, q: { page?: number; limit?: number; status?: InvitationStatus }) =>
    paged<'requests', JoinRequest>('requests', api.get(`/projects/${projectId}/join-requests`, { ...q })),
  accept: (projectId: number, requestId: number) =>
    api.post<{ request: JoinRequest }>(`/projects/${projectId}/join-requests/${requestId}/accept`).then((r) => r.data.request),
  reject: (projectId: number, requestId: number) =>
    api.post<{ request: JoinRequest }>(`/projects/${projectId}/join-requests/${requestId}/reject`).then((r) => r.data.request),
  mine: (q: { page?: number; limit?: number; status?: InvitationStatus }) => paged<'requests', JoinRequest>('requests', api.get('/join-requests', { ...q })),
  cancel: (requestId: number) => api.del(`/join-requests/${requestId}`),
};

// ---------- search ----------
export const searchApi = {
  all: (q: string, signal?: AbortSignal) => api.get<SearchResults>('/search', { q }, signal).then((r) => r.data),
};

// ---------- tasks ----------
export interface ProjectTasksQuery {
  page?: number;
  limit?: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee?: string;
  search?: string;
  overdue?: 'true' | 'false';
  sort?: 'newest' | 'deadline' | 'priority';
}
export interface TaskInput {
  title?: string;
  description?: string | null;
  deadline?: string | null;
  assignedToId?: number | null;
  priority?: TaskPriority;
  status?: TaskStatus;
}

export const tasksApi = {
  list: (id: number, q: ProjectTasksQuery) => paged<'tasks', Task>('tasks', api.get(`/projects/${id}/tasks`, { ...q })),
  get: (id: number, taskId: number) => api.get<{ task: Task }>(`/projects/${id}/tasks/${taskId}`).then((r) => r.data.task),
  create: (id: number, body: TaskInput) => api.post<{ task: Task }>(`/projects/${id}/tasks`, body).then((r) => r.data.task),
  update: (id: number, taskId: number, body: TaskInput) =>
    api.patch<{ task: Task }>(`/projects/${id}/tasks/${taskId}`, body).then((r) => r.data.task),
  remove: (id: number, taskId: number) => api.del(`/projects/${id}/tasks/${taskId}`),
  comments: (id: number, taskId: number) =>
    api.get<{ comments: TaskComment[] }>(`/projects/${id}/tasks/${taskId}/comments`).then((r) => r.data.comments),
  addComment: (id: number, taskId: number, body: { body: string; mentions: number[] }) =>
    api.post<{ comment: TaskComment }>(`/projects/${id}/tasks/${taskId}/comments`, body).then((r) => r.data.comment),
  removeComment: (id: number, taskId: number, commentId: number) => api.del(`/projects/${id}/tasks/${taskId}/comments/${commentId}`),
};

// ---------- chat ----------
export interface MessagePage {
  messages: Message[];
  pagination: { limit: number; hasMore: boolean; nextBefore: number | null };
}
export const messagesApi = {
  list: async (id: number, q: { limit?: number; before?: number }): Promise<MessagePage> => {
    const res = await api.get<{ messages: Message[] }>(`/projects/${id}/messages`, q);
    return { messages: res.data.messages, pagination: res.pagination as MessagePage['pagination'] };
  },
  send: (id: number, content: string) => api.post<{ message: Message }>(`/projects/${id}/messages`, { content }).then((r) => r.data.message),
};

// ---------- files ----------
export const attachmentsApi = {
  list: (id: number, q: { page?: number; limit?: number }) => paged<'attachments', Attachment>('attachments', api.get(`/projects/${id}/attachments`, { ...q })),
  upload: (id: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ attachment: Attachment }>(`/projects/${id}/attachments`, form).then((r) => r.data.attachment);
  },
  remove: (id: number, attachmentId: number) => api.del(`/projects/${id}/attachments/${attachmentId}`),
};

// ---------- notifications ----------
export const notificationsApi = {
  list: async (q: { page?: number; limit?: number; unread?: 'true' | 'false' }) => {
    const res = await api.get<{ notifications: Notification[]; unreadCount: number }>('/notifications', q);
    return { ...res.data, pagination: res.pagination as Pagination };
  },
  readAll: () => api.patch<{ updated: number }>('/notifications/read-all'),
  read: (id: number) => api.patch(`/notifications/${id}/read`),
};

// ---------- analytics ----------
export const analyticsApi = {
  me: () => api.get<MyDashboard>('/analytics/me').then((r) => r.data),
  ledProjects: () => api.get<LedProjectsAnalytics>('/analytics/projects').then((r) => r.data),
};

// ---------- admin ----------
export const adminApi = {
  stats: () => api.get<PlatformStats>('/admin/stats').then((r) => r.data),
  users: (q: { page?: number; limit?: number; role?: Role; search?: string }) => paged<'users', AdminUser>('users', api.get('/admin/users', { ...q })),
  setRole: (id: number, role: Role) => api.patch<{ user: AdminUser }>(`/admin/users/${id}/role`, { role }),
  remove: (id: number) => api.del(`/admin/users/${id}`),
};
