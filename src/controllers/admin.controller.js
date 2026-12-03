const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

const idParam = z.object({ id: z.coerce.number().int().positive() });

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

  res.json({ success: true, data: { user } });
});

const deleteUser = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);

  if (id === req.user.id) throw new ApiError(400, 'You cannot delete your own account');

  await prisma.user.delete({ where: { id } });
  res.json({ success: true, message: 'User deleted' });
});

module.exports = { listUsers, updateUserRole, deleteUser };