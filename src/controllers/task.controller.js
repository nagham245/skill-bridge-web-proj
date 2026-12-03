const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notification.service');
const { emitToProject } = require('../utils/realtime');

const STATUS = ['TODO', 'IN_PROGRESS', 'DONE'];
const PRIORITY = ['LOW', 'MEDIUM', 'HIGH'];

const taskIdParam = z.object({ taskId: z.coerce.number().int().positive().max(2147483647) });

const fields = {
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  deadline: z.coerce.date().nullable().optional(),
  assignedToId: z.number().int().positive().max(2147483647).nullable().optional(),
};

const createSchema = z
  .object({
    ...fields,
    priority: z.enum(PRIORITY).default('MEDIUM'),
    status: z.enum(STATUS).default('TODO'),
  })
  .strict();

// defaults are deliberately NOT used here, so a PATCH never resets untouched fields
const updateSchema = z
  .object({
    title: fields.title.optional(),
    description: fields.description,
    deadline: fields.deadline,
    assignedToId: fields.assignedToId,
    priority: z.enum(PRIORITY).optional(),
    status: z.enum(STATUS).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update',
  });

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(STATUS).optional(),
  priority: z.enum(PRIORITY).optional(),
  assignee: z.union([z.literal('me'), z.coerce.number().int().positive().max(2147483647)]).optional(),
  search: z.string().trim().min(1).optional(),
  overdue: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  sort: z.enum(['newest', 'deadline', 'priority']).default('newest'),
});

const orderByMap = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  deadline: [{ deadline: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
  priority: [{ priority: 'desc' }, { id: 'asc' }],
};

const taskSelect = {
  id: true,
  projectId: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  deadline: true,
  assignedToId: true,
  createdAt: true,
  updatedAt: true,
  assignee: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
};

const assertAssignee = async (projectId, userId) => {
  if (userId == null) return;
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });
  if (!membership) throw new ApiError(400, 'Assignee must be a member of this project');
};

const label = (status) => status.replace('_', ' ').toLowerCase();

const listTasks = asyncHandler(async (req, res) => {
  const { page, limit, status, priority, assignee, search, overdue, sort } = listQuery.parse(req.query);
  const assigneeId = assignee === 'me' ? req.user.id : assignee;

  const where = {
    projectId: req.access.project.id,
    ...(status && { status }),
    ...(priority && { priority }),
    ...(assigneeId && { assignedToId: assigneeId }),
    ...(search && { title: { contains: search, mode: 'insensitive' } }),
    ...(overdue && {
      AND: [{ deadline: { lt: new Date() } }, { status: { not: 'DONE' } }],
    }),
  };

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      select: taskSelect,
      orderBy: orderByMap[sort],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.task.count({ where }),
  ]);

  res.json({
    success: true,
    data: { tasks },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getTask = asyncHandler(async (req, res) => {
  const { taskId } = taskIdParam.parse(req.params);
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId: req.access.project.id },
    select: taskSelect,
  });
  if (!task) throw new ApiError(404, 'Task not found');
  res.json({ success: true, data: { task } });
});

const createTask = asyncHandler(async (req, res) => {
  const { project } = req.access;
  const data = createSchema.parse(req.body ?? {});
  await assertAssignee(project.id, data.assignedToId);

  const task = await prisma.task.create({
    data: { ...data, projectId: project.id, createdById: req.user.id },
    select: taskSelect,
  });

  if (task.assignedToId && task.assignedToId !== req.user.id) {
    await createNotification({
      userId: task.assignedToId,
      type: 'TASK_ASSIGNED',
      message: `${req.user.name} assigned you a task: "${task.title}"`,
      link: `/projects/${project.id}/tasks`,
    });
  }

  emitToProject(project.id, 'task:created', task);
  res.status(201).json({ success: true, data: { task } });
});

const updateTask = asyncHandler(async (req, res) => {
  const { project, isLeader } = req.access;
  const { taskId } = taskIdParam.parse(req.params);

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId: project.id },
    select: taskSelect,
  });
  if (!task) throw new ApiError(404, 'Task not found');

  const data = updateSchema.parse(req.body ?? {});

  if (!isLeader) {
    if (task.assignedToId !== req.user.id) {
      throw new ApiError(403, 'You can only update tasks assigned to you');
    }
    if (Object.keys(data).some((key) => key !== 'status')) {
      throw new ApiError(403, 'Members can only change the status of their own tasks');
    }
  }

  if (data.assignedToId !== undefined) await assertAssignee(project.id, data.assignedToId);

  const updated = await prisma.task.update({
    where: { id: taskId },
    // a new deadline gets a new reminder from the deadline job
    data: data.deadline !== undefined ? { ...data, reminderSentAt: null } : data,
    select: taskSelect,
  });

  if (
    data.assignedToId &&
    data.assignedToId !== task.assignedToId &&
    data.assignedToId !== req.user.id
  ) {
    await createNotification({
      userId: data.assignedToId,
      type: 'TASK_ASSIGNED',
      message: `${req.user.name} assigned you a task: "${updated.title}"`,
      link: `/projects/${project.id}/tasks`,
    });
  }

  if (data.status && data.status !== task.status) {
    // the assignee reports to the leader; the leader's changes go to the assignee
    const target = req.user.id === updated.assignedToId ? project.leaderId : updated.assignedToId;
    if (target && target !== req.user.id) {
      await createNotification({
        userId: target,
        type: 'TASK_UPDATED',
        message: `${req.user.name} moved "${updated.title}" to ${label(data.status)}`,
        link: `/projects/${project.id}/tasks`,
      });
    }
  }

  emitToProject(project.id, 'task:updated', updated);
  res.json({ success: true, data: { task: updated } });
});

const deleteTask = asyncHandler(async (req, res) => {
  const { project } = req.access;
  const { taskId } = taskIdParam.parse(req.params);

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId: project.id },
    select: { id: true },
  });
  if (!task) throw new ApiError(404, 'Task not found');

  await prisma.task.delete({ where: { id: taskId } });
  emitToProject(project.id, 'task:deleted', { id: taskId });
  res.json({ success: true, message: 'Task deleted' });
});

// ---------- tasks assigned to the current user, across all projects ----------

const myTasksQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(STATUS).optional(),
  priority: z.enum(PRIORITY).optional(),
  projectId: z.coerce.number().int().positive().max(2147483647).optional(),
  search: z.string().trim().min(1).optional(),
  overdue: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  sort: z.enum(['newest', 'deadline', 'priority']).default('deadline'),
});

const listMyTasks = asyncHandler(async (req, res) => {
  const { page, limit, status, priority, projectId, search, overdue, sort } = myTasksQuery.parse(req.query);

  const where = {
    assignedToId: req.user.id,
    ...(status && { status }),
    ...(priority && { priority }),
    ...(projectId && { projectId }),
    ...(search && { title: { contains: search, mode: 'insensitive' } }),
    ...(overdue && {
      AND: [{ deadline: { lt: new Date() } }, { status: { not: 'DONE' } }],
    }),
  };

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      select: { ...taskSelect, project: { select: { id: true, title: true, status: true } } },
      orderBy: orderByMap[sort],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.task.count({ where }),
  ]);

  res.json({
    success: true,
    data: { tasks },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

module.exports = { listTasks, getTask, createTask, updateTask, deleteTask, listMyTasks };