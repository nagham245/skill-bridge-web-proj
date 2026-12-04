const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

async function getProjectAccess(projectId, user) {
  if (!Number.isInteger(projectId) || projectId <= 0 || projectId > 2147483647) {
    throw new ApiError(400, 'Invalid project id');
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, title: true, leaderId: true, status: true, visibility: true },
  });
  if (!project) throw new ApiError(404, 'Project not found');

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: user.id } },
    select: { projectRole: true },
  });

  const isAdmin = user.role === 'ADMIN';
  return {
    project,
    membership,
    isMember: Boolean(membership) || isAdmin,
    isLeader: project.leaderId === user.id || isAdmin,
  };
}

// Attaches req.access. Private projects look non-existent to outsiders.
const requireMember = asyncHandler(async (req, res, next) => {
  const access = await getProjectAccess(Number(req.params.id), req.user);
  if (!access.isMember) {
    throw access.project.visibility === 'PRIVATE'
      ? new ApiError(404, 'Project not found')
      : new ApiError(403, 'You are not a member of this project');
  }
  req.access = access;
  next();
});

// Must run after requireMember
const requireLeader = (req, res, next) =>
  req.access?.isLeader
    ? next()
    : next(new ApiError(403, 'Only the project leader can do this'));

module.exports = { getProjectAccess, requireMember, requireLeader };