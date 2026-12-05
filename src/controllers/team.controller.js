const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notification.service');
const { emitToProject, removeUserFromProjectRoom } = require('../utils/realtime');

const STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];

const idParam = z.object({ id: z.coerce.number().int().positive().max(2147483647) });
const invitationIdParam = z.object({ invitationId: z.coerce.number().int().positive().max(2147483647) });
const userIdParam = z.object({ userId: z.coerce.number().int().positive().max(2147483647) });

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(STATUSES).optional(),
});

const inviteSchema = z
  .object({
    receiverId: z.number().int().positive().max(2147483647),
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
        // a join request still waiting for this user is now settled too
        await tx.joinRequest.updateMany({
          where: { projectId: invitation.projectId, userId: req.user.id, status: 'PENDING' },
          data: { status: 'ACCEPTED', respondedAt: new Date() },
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

// ---------- project roles and leadership ----------

const roleSchema = z.object({ projectRole: z.enum(['LEADER', 'MEMBER']) }).strict();
const transferSchema = z
  .object({ userId: z.number().int().positive().max(2147483647) })
  .strict();

// Project.leaderId and ProjectMember.projectRole always change together, in one transaction
async function transferLeadershipTo(req, newLeaderId) {
  const { project } = req.access;

  if (newLeaderId === project.leaderId) {
    throw new ApiError(400, 'This user is already the project leader');
  }

  const target = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: project.id, userId: newLeaderId } },
    select: { user: { select: { id: true, name: true } } },
  });
  if (!target) throw new ApiError(404, 'Member not found');

  await prisma.$transaction(async (tx) => {
    // the leaderId condition guards against two transfers racing each other
    const { count } = await tx.project.updateMany({
      where: { id: project.id, leaderId: project.leaderId },
      data: { leaderId: newLeaderId },
    });
    if (count === 0) throw new ApiError(409, 'Project leadership changed in the meantime, please retry');

    await tx.projectMember.updateMany({
      where: { projectId: project.id, userId: project.leaderId },
      data: { projectRole: 'MEMBER' },
    });
    await tx.projectMember.update({
      where: { projectId_userId: { projectId: project.id, userId: newLeaderId } },
      data: { projectRole: 'LEADER' },
    });
  });

  await createNotification({
    userId: newLeaderId,
    type: 'ROLE_CHANGED',
    message: `You are now the leader of "${project.title}"`,
    link: `/projects/${project.id}`,
  });
  if (req.user.id !== project.leaderId) {
    // an admin made the change: tell the previous leader too
    await createNotification({
      userId: project.leaderId,
      type: 'ROLE_CHANGED',
      message: `${target.user.name} is now the leader of "${project.title}"`,
      link: `/projects/${project.id}`,
    });
  }

  emitToProject(project.id, 'project:leader-changed', {
    projectId: project.id,
    previousLeaderId: project.leaderId,
    leaderId: newLeaderId,
  });

  return prisma.projectMember.findMany({
    where: { projectId: project.id },
    orderBy: [{ projectRole: 'asc' }, { joinedAt: 'asc' }],
    select: { projectRole: true, joinedAt: true, user: { select: { id: true, name: true } } },
  });
}

// POST /projects/:id/transfer-leadership  { userId }
const transferLeadership = asyncHandler(async (req, res) => {
  const { userId } = transferSchema.parse(req.body ?? {});
  const members = await transferLeadershipTo(req, userId);
  res.json({ success: true, message: 'Leadership transferred', data: { members } });
});

// PATCH /projects/:id/members/:userId/role  { projectRole }
// A project has exactly one leader, so promoting a member to LEADER transfers leadership;
// the current leader can only become a MEMBER by transferring leadership to someone else.
const changeMemberRole = asyncHandler(async (req, res) => {
  const { userId } = userIdParam.parse(req.params);
  const { projectRole } = roleSchema.parse(req.body ?? {});
  const { project } = req.access;

  if (projectRole === 'LEADER') {
    const members = await transferLeadershipTo(req, userId);
    return res.json({ success: true, message: 'Leadership transferred', data: { members } });
  }

  if (userId === project.leaderId) {
    throw new ApiError(400, 'Transfer leadership to another member before stepping down');
  }
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId: project.id, userId } },
    select: { projectRole: true, joinedAt: true, user: { select: { id: true, name: true } } },
  });
  if (!membership) throw new ApiError(404, 'Member not found');

  // already a MEMBER: nothing to change
  res.json({ success: true, message: 'Role unchanged', data: { member: membership } });
});

module.exports = {
  transferLeadership,
  changeMemberRole,
  sendInvitation,
  listProjectInvitations,
  cancelInvitation,
  listMyInvitations,
  respondToInvitation,
  listMembers,
  removeMember,
};