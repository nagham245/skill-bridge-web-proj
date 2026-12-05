const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification, notifyMany } = require('../services/notification.service');
const { emitToProject } = require('../utils/realtime');

const id = z.coerce.number().int().positive().max(2147483647);
const taskIdParam = z.object({ taskId: id });
const commentIdParam = z.object({ taskId: id, commentId: id });

const createSchema = z
  .object({
    body: z.string().trim().min(1, 'Write a comment first').max(1000),
    mentions: z.array(z.number().int().positive().max(2147483647)).max(20).default([]),
  })
  .strict();

const listQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).default(100) });

const commentSelect = {
  id: true,
  taskId: true,
  body: true,
  mentions: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
};

const findTask = async (projectId, taskId) => {
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId },
    select: { id: true, title: true, assignedToId: true, createdById: true },
  });
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
};

// GET /projects/:id/tasks/:taskId/comments — oldest first, like a conversation
const listComments = asyncHandler(async (req, res) => {
  const { taskId } = taskIdParam.parse(req.params);
  const { limit } = listQuery.parse(req.query);
  await findTask(req.access.project.id, taskId);

  const comments = await prisma.taskComment.findMany({
    where: { taskId },
    select: commentSelect,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: limit,
  });
  res.json({ success: true, data: { comments } });
});

// POST /projects/:id/tasks/:taskId/comments  { body, mentions: [userId] }
// Only current project members can be mentioned; anyone else in `mentions` is ignored.
const createComment = asyncHandler(async (req, res) => {
  const { project } = req.access;
  const { taskId } = taskIdParam.parse(req.params);
  const { body, mentions } = createSchema.parse(req.body ?? {});
  const task = await findTask(project.id, taskId);

  const requested = [...new Set(mentions)].filter((uid) => uid !== req.user.id);
  const valid = requested.length
    ? (
        await prisma.projectMember.findMany({
          where: { projectId: project.id, userId: { in: requested } },
          select: { userId: true },
        })
      ).map((m) => m.userId)
    : [];

  const comment = await prisma.taskComment.create({
    data: { taskId, authorId: req.user.id, body, mentions: valid },
    select: commentSelect,
  });

  const link = `/projects/${project.id}/tasks/${taskId}`;
  await notifyMany(valid, {
    type: 'MENTION',
    message: `${req.user.name} mentioned you on "${task.title}"`,
    link,
  });

  // the assignee hears about new comments on their task, unless they wrote it or were just mentioned
  const watcher = task.assignedToId;
  if (watcher && watcher !== req.user.id && !valid.includes(watcher)) {
    await createNotification({
      userId: watcher,
      type: 'TASK_COMMENT',
      message: `${req.user.name} commented on "${task.title}"`,
      link,
    });
  }

  emitToProject(project.id, 'task:comment', comment);
  res.status(201).json({ success: true, data: { comment } });
});

// DELETE /projects/:id/tasks/:taskId/comments/:commentId — the author or the project leader
const deleteComment = asyncHandler(async (req, res) => {
  const { project, isLeader } = req.access;
  const { taskId, commentId } = commentIdParam.parse(req.params);
  await findTask(project.id, taskId);

  const comment = await prisma.taskComment.findFirst({ where: { id: commentId, taskId } });
  if (!comment) throw new ApiError(404, 'Comment not found');
  if (comment.authorId !== req.user.id && !isLeader) {
    throw new ApiError(403, 'You can only delete your own comments');
  }

  await prisma.taskComment.delete({ where: { id: commentId } });
  emitToProject(project.id, 'task:comment-deleted', { id: commentId, taskId });
  res.json({ success: true, message: 'Comment deleted' });
});

module.exports = { listComments, createComment, deleteComment };
