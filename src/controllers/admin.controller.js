const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { disconnectUser } = require('../utils/realtime');

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

const idParam = z.object({ id: z.coerce.number().int().positive().max(2147483647) });

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  role: z.enum(['ADMIN', 'LEADER', 'MEMBER']).optional(),
  search: z.string().trim().min(1).optional(),
});

const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, role, search } = listQuery.parse(req.query);

  const where = {
    ...(role && { role }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  res.json({
    success: true,
    data: { users },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const updateUserRole = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { role } = z
    .object({ role: z.enum(['ADMIN', 'LEADER', 'MEMBER']) })
    .parse(req.body ?? {});

  if (id === req.user.id) throw new ApiError(400, 'You cannot change your own role');

  const user = await prisma.user.update({
    where: { id },
    data: { role },
    select: userSelect,
  });
  disconnectUser(id);

  res.json({ success: true, data: { user } });
});

const deleteUser = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);

  if (id === req.user.id) throw new ApiError(400, 'You cannot delete your own account');

  // Projects are never deleted as a side effect of deleting their leader
  const ledProjects = await prisma.project.count({ where: { leaderId: id } });
  if (ledProjects > 0) {
    throw new ApiError(
      409,
      `This user leads ${ledProjects} project(s). Transfer leadership or delete those projects first.`
    );
  }

  await prisma.user.delete({ where: { id } });
  disconnectUser(id);
  res.json({ success: true, message: 'User deleted' });
});

module.exports = { listUsers, updateUserRole, deleteUser };
// ---------- platform statistics ----------

const { countBy, percent, TASK_STATUSES, PROJECT_STATUSES, INVITATION_STATUSES, ROLES } = require('../utils/stats');

const getPlatformStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    usersByRole,
    newUsers,
    projectsByStatus,
    projectsByVisibility,
    newProjects,
    tasksByStatus,
    overdueTasks,
    invitationsByStatus,
    messageCount,
    messagesLast30Days,
    attachmentAgg,
    skillCount,
    userSkillCounts,
    projectSkillCounts,
  ] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.project.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.project.groupBy({ by: ['visibility'], _count: { _all: true } }),
    prisma.project.count({ where: { createdAt: { gte: since } } }),
    prisma.task.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.task.count({ where: { deadline: { lt: now }, status: { not: 'DONE' } } }),
    prisma.invitation.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.message.count(),
    prisma.message.count({ where: { createdAt: { gte: since } } }),
    prisma.attachment.aggregate({ _count: { _all: true }, _sum: { size: true } }),
    prisma.skill.count(),
    prisma.userSkill.groupBy({ by: ['skillId'], _count: { _all: true }, orderBy: { _count: { skillId: 'desc' } }, take: 10 }),
    prisma.projectSkill.groupBy({ by: ['skillId'], _count: { _all: true }, orderBy: { _count: { skillId: 'desc' } }, take: 10 }),
  ]);

  const skillIds = [...new Set([...userSkillCounts, ...projectSkillCounts].map((r) => r.skillId))];
  const skills = await prisma.skill.findMany({ where: { id: { in: skillIds } }, select: { id: true, name: true } });
  const skillName = Object.fromEntries(skills.map((s) => [s.id, s.name]));
  const named = (rows) => rows.map((r) => ({ skillId: r.skillId, name: skillName[r.skillId], count: r._count._all }));

  const users = countBy(usersByRole, 'role', ROLES);
  const projects = countBy(projectsByStatus, 'status', PROJECT_STATUSES);
  const tasks = countBy(tasksByStatus, 'status', TASK_STATUSES);
  const invitations = countBy(invitationsByStatus, 'status', INVITATION_STATUSES);
  const sum = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);
  const totalTasks = sum(tasks);
  const answered = invitations.ACCEPTED + invitations.REJECTED;

  res.json({
    success: true,
    data: {
      users: { total: sum(users), byRole: users, newLast30Days: newUsers },
      projects: {
        total: sum(projects),
        byStatus: projects,
        byVisibility: countBy(projectsByVisibility, 'visibility', ['PUBLIC', 'PRIVATE']),
        newLast30Days: newProjects,
      },
      tasks: {
        total: totalTasks,
        byStatus: tasks,
        overdue: overdueTasks,
        completionRate: percent(tasks.DONE, totalTasks),
      },
      invitations: {
        total: sum(invitations),
        byStatus: invitations,
        acceptanceRate: percent(invitations.ACCEPTED, answered),
      },
      messages: { total: messageCount, last30Days: messagesLast30Days },
      attachments: { total: attachmentAgg._count._all, totalSizeBytes: attachmentAgg._sum.size ?? 0 },
      skills: {
        total: skillCount,
        mostCommonAmongUsers: named(userSkillCounts),
        mostRequiredByProjects: named(projectSkillCounts),
      },
      generatedAt: now.toISOString(),
    },
  });
});

module.exports.getPlatformStats = getPlatformStats;
