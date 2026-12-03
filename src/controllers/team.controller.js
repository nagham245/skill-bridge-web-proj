const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notification.service');
const { emitToProject, removeUserFromProjectRoom } = require('../utils/realtime');

const STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];

const idParam = z.object({ id: z.coerce.number().int().positive() });
const invitationIdParam = z.object({ invitationId: z.coerce.number().int().positive() });
const userIdParam = z.object({ userId: z.coerce.number().int().positive() });

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(STATUSES).optional(),
});

const inviteSchema = z
  .object({
    receiverId: z.number().int().positive(),
    message: z.string().trim().max(300).optional(),
  })
  .strict();

const invitationSelect = {
  id: true,
  status: true,
  message: true,
  createdAt: true,
  respondedAt: true,
  project: { select: { id: true, title: true, category: true } },
  sender: { select: { id: true, name: true } },
  receiver: { select: { id: true, name: true } },
};

// ---------- invitations (project-scoped, leader only) ----------

const sendInvitation = asyncHandler(async (req, res) => {
  const { project } = req.access;
  const { receiverId, message } = inviteSchema.parse(req.body ?? {});

  if (['COMPLETED', 'ARCHIVED'].includes(project.status)) {
    throw new ApiError(400, 'Cannot invite people to a completed or archived project');
  }
  if (receiverId === req.user.id) throw new ApiError(400, 'You cannot invite yourself');

  const receiver = await prisma.user.findUnique({
    where: { id: receiverId },
    select: { id: true, role: true },
  });
  if (!receiver || receiver.role === 'ADMIN') throw new ApiError(404, 'User not found');

  const alreadyMember = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: project.id, userId: receiverId } },
  });
  if (alreadyMember) throw new ApiError(409, 'User is already a member of this project');

  const existing = await prisma.invitation.findUnique({
    where: { projectId_receiverId: { projectId: project.id, receiverId } },
  });
  if (existing?.status === 'PENDING') {
    throw new ApiError(409, 'An invitation is already pending for this user');
  }

  // One row per (project, receiver): re-inviting resets the old row to PENDING.
  const data = {
    senderId: req.user.id,
    status: 'PENDING',
    message: message ?? null,
    respondedAt: null,
    createdAt: new Date(),
  };

  const invitation = existing
    ? await prisma.invitation.update({
        where: { id: existing.id },
        data,
        select: invitationSelect,
      })
    : await prisma.invitation.create({
        data: { projectId: project.id, receiverId, ...data },
        select: invitationSelect,
      });

  await createNotification({
    userId: receiverId,
    type: 'INVITATION',
    message: `${req.user.name} invited you to join "${project.title}"`,
    link: '/invitations',
  });

  res.status(201).json({ success: true, data: { invitation } });
});

const listProjectInvitations = asyncHandler(async (req, res) => {
  const { page, limit, status } = listQuery.parse(req.query);
  const where = { projectId: req.access.project.id, ...(status && { status }) };

  const [invitations, total] = await Promise.all([
    prisma.invitation.findMany({
      where,
      select: invitationSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.invitation.count({ where }),
  ]);

  res.json({
    success: true,
    data: { invitations },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const cancelInvitation = asyncHandler(async (req, res) => {
  const { invitationId } = invitationIdParam.parse(req.params);

  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, projectId: req.access.project.id },
  });
  if (!invitation) throw new ApiError(404, 'Invitation not found');
  if (invitation.status !== 'PENDING') {
    throw new ApiError(409, 'Only pending invitations can be cancelled');
  }

  const updated = await prisma.invitation.update({
    where: { id: invitationId },
    data: { status: 'CANCELLED', respondedAt: new Date() },
    select: invitationSelect,
  });

  res.json({ success: true, data: { invitation: updated } });
});

// ---------- invitations (receiver side) ----------

const listMyInvitations = asyncHandler(async (req, res) => {
  const { page, limit, status } = listQuery.parse(req.query);
  const where = { receiverId: req.user.id, ...(status && { status }) };

  const [invitations, total] = await Promise.all([
    prisma.invitation.findMany({
      where,
      select: invitationSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.invitation.count({ where }),
  ]);

  res.json({
    success: true,
    data: { invitations },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const respondToInvitation = (newStatus) =>
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);

    const invitation = await prisma.invitation.findUnique({
      where: { id },
      include: { project: { select: { id: true, title: true, status: true } } },
    });
    if (!invitation || invitation.receiverId !== req.user.id) {
      throw new ApiError(404, 'Invitation not found');
    }
    if (invitation.status !== 'PENDING') {
      throw new ApiError(409, `Invitation was already ${invitation.status.toLowerCase()}`);
    }
    if (newStatus === 'ACCEPTED' && ['COMPLETED', 'ARCHIVED'].includes(invitation.project.status)) {
      throw new ApiError(400, 'This project is no longer accepting members');
    }

    await prisma.$transaction(async (tx) => {
      // the status condition guards against a double click or a race
      const { count } = await tx.invitation.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: newStatus, respondedAt: new Date() },
      });
      if (count === 0) throw new ApiError(409, 'Invitation is no longer pending');

      if (newStatus === 'ACCEPTED') {
        await tx.projectMember.upsert({
          where: {
            projectId_userId: { projectId: invitation.projectId, userId: req.user.id },
          },
          update: {},
          create: { projectId: invitation.projectId, userId: req.user.id, projectRole: 'MEMBER' },
        });
      }
    });

    await createNotification({
      userId: invitation.senderId,
      type: 'INVITATION_RESPONSE',
      message: `${req.user.name} ${newStatus === 'ACCEPTED' ? 'accepted' : 'declined'} your invitation to "${invitation.project.title}"`,
      link: `/projects/${invitation.projectId}`,
    });

    const updated = await prisma.invitation.findUnique({
      where: { id },
      select: invitationSelect,
    });
    res.json({ success: true, data: { invitation: updated } });
  });

// ---------- members ----------

const listMembers = asyncHandler(async (req, res) => {
  const members = await prisma.projectMember.findMany({
    where: { projectId: req.access.project.id },
    orderBy: [{ projectRole: 'asc' }, { joinedAt: 'asc' }],
    select: {
      projectRole: true,
      joinedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          bio: true,
          availability: true,
          skills: {
            select: {
              proficiency: true,
              skill: { select: { id: true, name: true, category: true } },
            },
          },
        },
      },
    },
  });

  res.json({ success: true, data: { members } });
});

// The leader removes a member, or a member removes themselves (leaves)
const removeMember = asyncHandler(async (req, res) => {
  const { userId } = userIdParam.parse(req.params);
  const { project, isLeader } = req.access;
  const isSelf = userId === req.user.id;

  if (!isLeader && !isSelf) {
    throw new ApiError(403, 'Only the project leader can remove members');
  }
  if (userId === project.leaderId) {
    throw new ApiError(400, 'The project leader cannot be removed');
  }

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: project.id, userId } },
  });
  if (!membership) throw new ApiError(404, 'Member not found');

  await prisma.$transaction([
    prisma.task.updateMany({
      where: { projectId: project.id, assignedToId: userId },
      data: { assignedToId: null },
    }),
    prisma.projectMember.delete({
      where: { projectId_userId: { projectId: project.id, userId } },
    }),
  ]);

  removeUserFromProjectRoom(userId, project.id);
  emitToProject(project.id, 'member:removed', { userId });

  if (isSelf) {
    await createNotification({
      userId: project.leaderId,
      type: 'MEMBER_REMOVED',
      message: `${req.user.name} left "${project.title}"`,
      link: `/projects/${project.id}`,
    });
  } else {
    await createNotification({
      userId,
      type: 'MEMBER_REMOVED',
      message: `You were removed from "${project.title}"`,
      link: '/projects',
    });
  }

  res.json({ success: true, message: isSelf ? 'You left the project' : 'Member removed' });
});

module.exports = {
  sendInvitation,
  listProjectInvitations,
  cancelInvitation,
  listMyInvitations,
  respondToInvitation,
  listMembers,
  removeMember,
};