import type {
  Availability,
  InvitationStatus,
  NotificationType,
  Proficiency,
  ProjectStatus,
  Role,
  TaskPriority,
  TaskStatus,
  Visibility,
} from './types';

export const ROLE_LABEL: Record<Role, string> = { ADMIN: 'Admin', LEADER: 'Leader', MEMBER: 'Member' };
export const PROFICIENCY_LABEL: Record<Proficiency, string> = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' };
export const AVAILABILITY_LABEL: Record<Availability, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  WEEKENDS: 'Weekends',
  FLEXIBLE: 'Flexible',
};
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  ARCHIVED: 'Archived',
};
export const VISIBILITY_LABEL: Record<Visibility, string> = { PUBLIC: 'Public', PRIVATE: 'Private' };
export const INVITATION_STATUS_LABEL: Record<InvitationStatus, string> = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  REJECTED: 'Declined',
  CANCELLED: 'Cancelled',
};
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = { TODO: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done' };
export const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' };
export const NOTIFICATION_TYPE_LABEL: Record<NotificationType, string> = {
  INVITATION: 'Invitation',
  INVITATION_RESPONSE: 'Invitation response',
  TASK_ASSIGNED: 'Task assigned',
  TASK_UPDATED: 'Task updated',
  MESSAGE: 'Message',
  MEMBER_REMOVED: 'Team change',
  ROLE_CHANGED: 'Role changed',
  TASK_DEADLINE: 'Deadline',
  JOIN_REQUEST: 'Join request',
  JOIN_REQUEST_RESPONSE: 'Join request answered',
  MENTION: 'Mention',
  TASK_COMMENT: 'Task comment',
};

export const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];
export const TASK_PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH'];
export const PROJECT_STATUSES: ProjectStatus[] = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'];
export const AVAILABILITIES: Availability[] = ['FULL_TIME', 'PART_TIME', 'WEEKENDS', 'FLEXIBLE'];
export const PROFICIENCIES: Proficiency[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
export const ROLES: Role[] = ['ADMIN', 'LEADER', 'MEMBER'];
