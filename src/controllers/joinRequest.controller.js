const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateMatch } = require('../utils/matching');
const { createNotification } = require('../services/notification.service');
const { emitToProject } = require('../utils/realtime');

const STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];
const CLOSED = ['COMPLETED', 'ARCHIVED'];

const id = z.coerce.number().int().positive().max(2147483647);
const projectIdParam = z.object({ id });
const requestIdParam = z.object({ requestId: id });

const createSchema = z.object({ message: z.string().trim().max(300).optional() }).strict();

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(STATUSES).optional(),
});

const requestSelect = {
  id: true,
  status: true,
  message: true,
  createdAt: true,
  respondedAt: true,
  project: { select: { id: true, title: true, category: true, status: true } },
  user: {
    select: {
      id: true,
      name: true,
      availability: true,
      skills: { select: { proficiency: true, skill: { select: { id: true, name: true, category: true } } } },
    },
  },
};

const paginated = async (where, { page, limit }) => {
  const [requests, total] = await Promise.all([
    prisma.joinRequest.findMany({
      where,
      select: requestSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.joinRequest.count({ where }),
  ]);
  return { requests, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

// POST /projects/:id/join-requests  { message? }
const createJoinRequest = asyncHandler(async (req, res) => {
  const { id: projectId } = projectIdParam.parse(req.params);
  const { message } = createSchema.parse(req.body ?? {});

  if (req.user.role === 'ADMIN') throw new ApiError(400, 'Admins cannot join projects');

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, title: true, status: true, visibility: true, leaderId: true },
  });
  // private projects look like they don't exist to outsiders
  if (!project || project.visibility !== 'PUBLIC') throw new ApiError(404, 'Project not found');
  if (CLOSED.includes(project.status)) throw new ApiError(400, 'This project is no longer accepting members');

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: req.user.id } },
  });
  if (membership) throw new ApiError(409, 'You are already a member of this project');

  const invitation = await prisma.invitation.findUnique({
    where: { projectId_receiverId: { projectId, receiverId: req.user.id } },
    select: { status: true },
  });
  if (invitation?.status === 'PENDING') {
    throw new ApiError(409, 'You already have an invitation to this project. Accept it from Invitations.');
  }

  const existing = await prisma.joinRequest.findUnique({
    where: { projectId_userId: { projectId, userId: req.user.id } },
  });
  if (existing?.status === 'PENDING') throw new ApiError(409, 'You already asked to join this project');

  // One row per (project, user): asking again resets the old row to PENDING.
  const data = { status: 'PENDING', message: message || null, respondedAt: null, createdAt: new Date() };
  const request = existing
    ? await prisma.joinRequest.update({ where: { id: existing.id }, data, select: requestSelect })
    : await prisma.joinRequest.create({
        data: { projectId, userId: req.user.id, ...data },
        select: requestSelect,
      });

  await createNotification({
    userId: project.leaderId,
    type: 'JOIN_REQUEST',
    message: `${req.user.name} asked to join "${project.title}"`,
    link: `/projects/${projectId}/team`,
  });

  res.status(201).json({ success: true, data: { request } });
});

// GET /projects/:id/join-requests  (leader) — each request carries the applicant's skill match
const listProjectJoinRequests = asyncHandler(async (req, res) => {
  const q = listQuery.parse(req.query);
  const projectId = req.access.project.id;
  const where = { projectId, ...(q.status && { status: q.status }) };

  const [{ requests, pagination }, required] = await Promise.all([
    paginated(where, q),
    prisma.projectSkill.findMany({ where: { projectId }, select: { skill: { select: { id: true, name: true } } } }),
  ]);
  const requiredSkills = required.map((r) => r.skill);

  res.json({
    success: true,
    data: {
      requests: requests.map((r) => ({
        ...r,
        match: calculateMatch(requiredSkills, r.user.skills.map((s) => s.skill.id)),
      })),
    },
    pagination,
  });
});

// POST /projects/:id/join-requests/:requestId/accept|reject  (leader)
const respondToJoinRequest = (newStatus) =>
  asyncHandler(async (req, res) => {
    const { requestId } = requestIdParam.parse(req.params);
    const { project } = req.access;

    const request = await prisma.joinRequest.findFirst({ where: { id: requestId, projectId: project.id } });
    if (!request) throw new ApiError(404, 'Join request not found');
    if (request.status !== 'PENDING') {
      throw new ApiError(409, `This request was already ${request.status.toLowerCase()}`);
    }
    if (newStatus === 'ACCEPTED' && CLOSED.includes(project.status)) {
      throw new ApiError(400, 'This project is no longer accepting members');
    }

    await prisma.$transaction(async (tx) => {
      // the status condition guards against a double click or two leaders racing
      const { count } = await tx.joinRequest.updateMany({
        where: { id: requestId, status: 'PENDING' },
        data: { status: newStatus, respondedAt: new Date() },
      });
      if (count === 0) throw new ApiError(409, 'This request is no longer pending');

      if (newStatus === 'ACCEPTED') {
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId: project.id, userId: request.userId } },
          update: {},
          create: { projectId: project.id, userId: request.userId, projectRole: 'MEMBER' },
        });
        // an invitation still waiting for this user is now settled too
        await tx.invitation.updateMany({
          where: { projectId: project.id, receiverId: request.userId, status: 'PENDING' },
          data: { status: 'ACCEPTED', respondedAt: new Date() },
        });
      }
    });

    await createNotification({
      userId: request.userId,
      type: 'JOIN_REQUEST_RESPONSE',
      message:
        newStatus === 'ACCEPTED'
          ? `Your request to join "${project.title}" was accepted`
          : `Your request to join "${project.title}" was declined`,
      link: newStatus === 'ACCEPTED' ? `/projects/${project.id}` : '/projects',
    });
    if (newStatus === 'ACCEPTED') emitToProject(project.id, 'member:added', { userId: request.userId });

    const updated = await prisma.joinRequest.findUnique({ where: { id: requestId }, select: requestSelect });
    res.json({ success: true, data: { request: updated } });
  });

// GET /join-requests  — the current user's own requests
const listMyJoinRequests = asyncHandler(async (req, res) => {
  const q = listQuery.parse(req.query);
  const { requests, pagination } = await paginated(
    { userId: req.user.id, ...(q.status && { status: q.status }) },
    q
  );
  res.json({ success: true, data: { requests }, pagination });
});

// DELETE /join-requests/:requestId  — withdraw a pending request
const cancelMyJoinRequest = asyncHandler(async (req, res) => {
  const { requestId } = requestIdParam.parse(req.params);
  const request = await prisma.joinRequest.findUnique({ where: { id: requestId } });
  if (!request || request.userId !== req.user.id) throw new ApiError(404, 'Join request not found');

  const { count } = await prisma.joinRequest.updateMany({
    where: { id: requestId, status: 'PENDING' },
    data: { status: 'CANCELLED', respondedAt: new Date() },
  });
  if (count === 0) throw new ApiError(409, 'Only pending requests can be withdrawn');

  const updated = await prisma.joinRequest.findUnique({ where: { id: requestId }, select: requestSelect });
  res.json({ success: true, data: { request: updated } });
});

module.exports = {
  createJoinRequest,
  listProjectJoinRequests,
  respondToJoinRequest,
  listMyJoinRequests,
  cancelMyJoinRequest,
};
