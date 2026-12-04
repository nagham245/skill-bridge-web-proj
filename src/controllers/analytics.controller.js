const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const {
  countBy,
  percent,
  TASK_STATUSES,
  TASK_PRIORITIES,
  INVITATION_STATUSES,
  PROFICIENCY_RANK,
} = require('../utils/stats');

const DAY = 24 * 60 * 60 * 1000;
const total = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);

// Task summary for one `where` filter: counts by status, overdue, due soon, completion rate
async function taskSummary(where, now) {
  const [byStatusRows, overdue, dueSoon] = await Promise.all([
    prisma.task.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.task.count({ where: { ...where, deadline: { lt: now }, status: { not: 'DONE' } } }),
    prisma.task.count({
      where: { ...where, deadline: { gte: now, lte: new Date(now.getTime() + 7 * DAY) }, status: { not: 'DONE' } },
    }),
  ]);
  const byStatus = countBy(byStatusRows, 'status', TASK_STATUSES);
  const all = total(byStatus);
  return { total: all, byStatus, overdue, dueNext7Days: dueSoon, completionRate: percent(byStatus.DONE, all) };
}

// GET /analytics/me: the member dashboard (own task summary, projects, invitations, notifications)
const getMyDashboard = asyncHandler(async (req, res) => {
  const now = new Date();
  const userId = req.user.id;

  const [tasks, upcoming, memberOf, leading, pendingInvitations, unreadNotifications] = await Promise.all([
    taskSummary({ assignedToId: userId }, now),
    prisma.task.findMany({
      where: { assignedToId: userId, status: { not: 'DONE' }, deadline: { not: null } },
      orderBy: [{ deadline: 'asc' }, { id: 'asc' }],
      take: 5,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        deadline: true,
        project: { select: { id: true, title: true } },
      },
    }),
    prisma.projectMember.count({ where: { userId } }),
    prisma.project.count({ where: { leaderId: userId } }),
    prisma.invitation.count({ where: { receiverId: userId, status: 'PENDING' } }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  res.json({
    success: true,
    data: {
      tasks,
      upcomingTasks: upcoming,
      projects: { memberOf, leading },
      pendingInvitations,
      unreadNotifications,
    },
  });
});

// GET /analytics/projects: progress of every project the current user leads
const getLedProjectsAnalytics = asyncHandler(async (req, res) => {
  const now = new Date();

  const projects = await prisma.project.findMany({
    where: { leaderId: req.user.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, title: true, status: true, _count: { select: { members: true } } },
  });
  const ids = projects.map((p) => p.id);

  const [statusRows, overdueRows, pendingRows] = await Promise.all([
    prisma.task.groupBy({ by: ['projectId', 'status'], where: { projectId: { in: ids } }, _count: { _all: true } }),
    prisma.task.groupBy({
      by: ['projectId'],
      where: { projectId: { in: ids }, deadline: { lt: now }, status: { not: 'DONE' } },
      _count: { _all: true },
    }),
    prisma.invitation.groupBy({
      by: ['projectId'],
      where: { projectId: { in: ids }, status: 'PENDING' },
      _count: { _all: true },
    }),
  ]);

  const result = projects.map((p) => {
    const byStatus = countBy(statusRows.filter((r) => r.projectId === p.id), 'status', TASK_STATUSES);
    const all = total(byStatus);
    return {
      id: p.id,
      title: p.title,
      status: p.status,
      memberCount: p._count.members,
      pendingInvitations: pendingRows.find((r) => r.projectId === p.id)?._count._all ?? 0,
      tasks: {
        total: all,
        byStatus,
        overdue: overdueRows.find((r) => r.projectId === p.id)?._count._all ?? 0,
        completionRate: percent(byStatus.DONE, all),
      },
    };
  });

  const totals = result.reduce(
    (acc, p) => {
      acc.tasks += p.tasks.total;
      acc.done += p.tasks.byStatus.DONE;
      acc.overdue += p.tasks.overdue;
      return acc;
    },
    { tasks: 0, done: 0, overdue: 0 }
  );

  res.json({
    success: true,
    data: {
      summary: {
        projects: result.length,
        tasks: totals.tasks,
        overdueTasks: totals.overdue,
        completionRate: percent(totals.done, totals.tasks),
      },
      projects: result,
    },
  });
});

// GET /projects/:id/analytics: progress for all members; team performance and invitations for the leader
const getProjectAnalytics = asyncHandler(async (req, res) => {
  const now = new Date();
  const { project, isLeader } = req.access;
  const projectId = project.id;

  const [tasks, priorityRows, unassigned, members, requiredSkills, messages, messagesLast7Days, attachments] =
    await Promise.all([
      taskSummary({ projectId }, now),
      prisma.task.groupBy({ by: ['priority'], where: { projectId }, _count: { _all: true } }),
      prisma.task.count({ where: { projectId, assignedToId: null } }),
      prisma.projectMember.findMany({
        where: { projectId },
        orderBy: [{ projectRole: 'asc' }, { joinedAt: 'asc' }],
        select: {
          projectRole: true,
          user: {
            select: {
              id: true,
              name: true,
              skills: { select: { skillId: true, proficiency: true } },
            },
          },
        },
      }),
      prisma.projectSkill.findMany({
        where: { projectId },
        select: { requiredLevel: true, skill: { select: { id: true, name: true } } },
      }),
      prisma.message.count({ where: { projectId } }),
      prisma.message.count({ where: { projectId, createdAt: { gte: new Date(now.getTime() - 7 * DAY) } } }),
      prisma.attachment.count({ where: { projectId } }),
    ]);

  // skill coverage: a required skill is covered when a member has it at the required level or above
  const skillCoverage = requiredSkills.map(({ skill, requiredLevel }) => {
    const coveredBy = members
      .filter((m) =>
        m.user.skills.some(
          (s) => s.skillId === skill.id && PROFICIENCY_RANK[s.proficiency] >= PROFICIENCY_RANK[requiredLevel]
        )
      )
      .map((m) => ({ id: m.user.id, name: m.user.name }));
    return { skillId: skill.id, name: skill.name, requiredLevel, covered: coveredBy.length > 0, coveredBy };
  });
  const coveredCount = skillCoverage.filter((s) => s.covered).length;

  const data = {
    project: { id: project.id, title: project.title, status: project.status },
    tasks: {
      ...tasks,
      byPriority: countBy(priorityRows, 'priority', TASK_PRIORITIES),
      unassigned,
    },
    team: { memberCount: members.length },
    skills: {
      required: skillCoverage.length,
      covered: coveredCount,
      coverageRate: percent(coveredCount, skillCoverage.length),
      details: skillCoverage,
    },
    activity: { messages, messagesLast7Days, attachments },
  };

  if (isLeader) {
    const [perMemberRows, perMemberOverdue, invitationRows] = await Promise.all([
      prisma.task.groupBy({
        by: ['assignedToId', 'status'],
        where: { projectId, assignedToId: { not: null } },
        _count: { _all: true },
      }),
      prisma.task.groupBy({
        by: ['assignedToId'],
        where: { projectId, assignedToId: { not: null }, deadline: { lt: now }, status: { not: 'DONE' } },
        _count: { _all: true },
      }),
      prisma.invitation.groupBy({ by: ['status'], where: { projectId }, _count: { _all: true } }),
    ]);

    data.team.performance = members.map((m) => {
      const byStatus = countBy(perMemberRows.filter((r) => r.assignedToId === m.user.id), 'status', TASK_STATUSES);
      const assigned = total(byStatus);
      return {
        userId: m.user.id,
        name: m.user.name,
        projectRole: m.projectRole,
        assigned,
        byStatus,
        overdue: perMemberOverdue.find((r) => r.assignedToId === m.user.id)?._count._all ?? 0,
        completionRate: percent(byStatus.DONE, assigned),
      };
    });
    data.invitations = countBy(invitationRows, 'status', INVITATION_STATUSES);
  }

  res.json({ success: true, data });
});

module.exports = { getMyDashboard, getLedProjectsAnalytics, getProjectAnalytics };
