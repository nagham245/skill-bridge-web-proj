const { z } = require('zod');
const prisma = require('../config/prisma');
const { getProjectAccess } = require('../middleware/projectAccess');
const ApiError = require('../utils/ApiError');
const { emitToProject } = require('../utils/realtime');
const { notifyMany } = require('./notification.service');

const contentSchema = z.string().trim().min(1).max(2000);

const messageSelect = {
  id: true,
  projectId: true,
  content: true,
  createdAt: true,
  sender: { select: { id: true, name: true } },
};

// Used by both the REST endpoint and the socket handler
async function createMessage({ projectId, user, content }) {
  const text = contentSchema.parse(content);

  const access = await getProjectAccess(projectId, user);
  if (!access.isMember) throw new ApiError(403, 'You are not a member of this project');

  const message = await prisma.message.create({
    data: { projectId, senderId: user.id, content: text },
    select: messageSelect,
  });

  emitToProject(projectId, 'message:new', message);

  const others = await prisma.projectMember.findMany({
    where: { projectId, userId: { not: user.id } },
    select: { userId: true },
  });
  await notifyMany(
    others.map((m) => m.userId),
    {
      type: 'MESSAGE',
      message: `New messages in "${access.project.title}"`,
      link: `/projects/${projectId}/messages`,
      collapse: true,
    }
  );

  return message;
}

module.exports = { createMessage, messageSelect };