// Shapes returned by the SkillBridge API (see docs/API.md and /api/docs).

export type Role = 'ADMIN' | 'LEADER' | 'MEMBER';
export type Proficiency = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type Availability = 'FULL_TIME' | 'PART_TIME' | 'WEEKENDS' | 'FLEXIBLE';
export type ProjectStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'ARCHIVED';
export type Visibility = 'PUBLIC' | 'PRIVATE';
export type ProjectRole = 'LEADER' | 'MEMBER';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type NotificationType =
  | 'INVITATION'
  | 'INVITATION_RESPONSE'
  | 'TASK_ASSIGNED'
  | 'TASK_UPDATED'
  | 'MESSAGE'
  | 'MEMBER_REMOVED'
  | 'ROLE_CHANGED'
  | 'TASK_DEADLINE'
  | 'JOIN_REQUEST'
  | 'JOIN_REQUEST_RESPONSE'
  | 'MENTION'
  | 'TASK_COMMENT';

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface UserBasic {
  id: number;
  name: string;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  bio?: string | null;
  availability?: Availability | null;
  createdAt?: string;
}

export interface Skill {
  id: number;
  name: string;
  category: string | null;
}

export interface UserSkill {
  proficiency: Proficiency;
  skill: Skill;
}

export interface PublicUser {
  id: number;
  name: string;
  role: Role;
  bio: string | null;
  availability: Availability | null;
  interests: string[];
  createdAt: string;
  skills: UserSkill[];
}

export interface OwnUser extends PublicUser {
  email: string;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Match {
  score: number;
  matchedCount: number;
  totalRequired: number;
  matched: string[];
  missing: string[];
  explanation: string;
}

export interface RequiredSkill {
  requiredLevel: Proficiency;
  skill: Skill;
}

export interface Project {
  id: number;
  title: string;
  description: string;
  category: string | null;
  status: ProjectStatus;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
  leader: UserBasic;
  skills: RequiredSkill[];
  memberCount: number;
  match?: Match;
}

export interface MemberBasic {
  projectRole: ProjectRole;
  joinedAt: string;
  user: UserBasic;
}

export interface ProjectDetail extends Project {
  members: MemberBasic[];
  viewer: {
    projectRole: ProjectRole | null;
    canManage: boolean;
    joinRequest: { id: number; status: InvitationStatus; createdAt: string } | null;
  };
}

export interface Member {
  projectRole: ProjectRole;
  joinedAt: string;
  user: {
    id: number;
    name: string;
    bio: string | null;
    availability: Availability | null;
    skills: UserSkill[];
  };
}

export interface Candidate {
  id: number;
  name: string;
  bio: string | null;
  availability: Availability | null;
  interests: string[];
  skills: UserSkill[];
  match: Match;
}

export interface Invitation {
  id: number;
  status: InvitationStatus;
  message: string | null;
  createdAt: string;
  respondedAt: string | null;
  project: { id: number; title: string; category: string | null };
  sender: UserBasic;
  receiver: UserBasic;
}

export interface Task {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string | null;
  assignedToId: number | null;
  createdAt: string;
  updatedAt: string;
  assignee: UserBasic | null;
  createdBy: UserBasic | null;
}

export interface MyTask extends Task {
  project: { id: number; title: string; status: ProjectStatus };
}

export interface Message {
  id: number;
  projectId: number;
  content: string;
  createdAt: string;
  sender: UserBasic | null;
}

export interface Notification {
  id: number;
  userId: number;
  type: NotificationType;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface Attachment {
  id: number;
  projectId: number;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedBy: UserBasic | null;
}

export type StatusCounts = Record<TaskStatus, number>;

export interface TaskSummary {
  total: number;
  byStatus: StatusCounts;
  overdue: number;
  dueNext7Days: number;
  completionRate: number;
}

export interface MyDashboard {
  tasks: TaskSummary;
  upcomingTasks: {
    id: number;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    deadline: string;
    project: { id: number; title: string };
  }[];
  projects: { memberOf: number; leading: number };
  pendingInvitations: number;
  unreadNotifications: number;
}

export interface LedProjectsAnalytics {
  summary: { projects: number; tasks: number; overdueTasks: number; completionRate: number };
  projects: {
    id: number;
    title: string;
    status: ProjectStatus;
    memberCount: number;
    pendingInvitations: number;
    tasks: { total: number; byStatus: StatusCounts; overdue: number; completionRate: number };
  }[];
}

export interface ProjectAnalytics {
  project: { id: number; title: string; status: ProjectStatus };
  tasks: TaskSummary & { byPriority: Record<TaskPriority, number>; unassigned: number };
  team: {
    memberCount: number;
    performance?: {
      userId: number;
      name: string;
      projectRole: ProjectRole;
      assigned: number;
      byStatus: StatusCounts;
      overdue: number;
      completionRate: number;
    }[];
  };
  skills: {
    required: number;
    covered: number;
    coverageRate: number;
    details: {
      skillId: number;
      name: string;
      requiredLevel: Proficiency;
      covered: boolean;
      coveredBy: UserBasic[];
    }[];
  };
  activity: { messages: number; messagesLast7Days: number; attachments: number };
  invitations?: Record<InvitationStatus, number>;
}

export interface PlatformStats {
  users: { total: number; byRole: Record<Role, number>; newLast30Days: number };
  projects: {
    total: number;
    byStatus: Record<ProjectStatus, number>;
    byVisibility: Record<Visibility, number>;
    newLast30Days: number;
  };
  tasks: { total: number; byStatus: StatusCounts; overdue: number; completionRate: number };
  invitations: { total: number; byStatus: Record<InvitationStatus, number>; acceptanceRate: number };
  messages: { total: number; last30Days: number };
  attachments: { total: number; totalSizeBytes: number };
  skills: {
    total: number;
    mostCommonAmongUsers: { skillId: number; name: string; count: number }[];
    mostRequiredByProjects: { skillId: number; name: string; count: number }[];
  };
  generatedAt: string;
}

export interface JoinRequest {
  id: number;
  status: InvitationStatus;
  message: string | null;
  createdAt: string;
  respondedAt: string | null;
  project: { id: number; title: string; category: string | null; status: ProjectStatus };
  user: { id: number; name: string; availability: Availability | null; skills: UserSkill[] };
  match?: Match;
}

export interface TaskComment {
  id: number;
  taskId: number;
  body: string;
  mentions: number[];
  createdAt: string;
  author: UserBasic | null;
}

export interface RecommendedProject {
  id: number;
  title: string;
  description: string;
  category: string | null;
  status: ProjectStatus;
  leader: UserBasic;
  skills: RequiredSkill[];
  memberCount: number;
  joinRequestStatus: InvitationStatus | null;
  match: Match;
}

export interface LeaderRecommendation {
  project: { id: number; title: string; status: ProjectStatus };
  requiredCount: number;
  missingSkills: { id: number; name: string; requiredLevel: Proficiency }[];
  pendingJoinRequests: number;
  people: { id: number; name: string; availability: Availability | null; covers: string[]; match: Match }[];
}

export interface Recommendations {
  needsSkills: boolean;
  projects: RecommendedProject[];
  leader: LeaderRecommendation[];
}

export interface SearchResults {
  projects: { id: number; title: string; category: string | null; status: ProjectStatus; memberCount: number }[];
  users: { id: number; name: string; role: Role; skills: string[] }[];
  tasks: { id: number; title: string; status: TaskStatus; priority: TaskPriority; project: { id: number; title: string } }[];
}
