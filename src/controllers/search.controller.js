const { z } = require('zod');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');

const searchQuery = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(10).default(5),
});

// GET /search?q=  — projects, people and tasks the current user is allowed to see
const search = asyncHandler(async (req, res) => {
  const { q, limit } = searchQuery.parse(req.query);
  const { id: userId, role } = req.user;
  const isAdmin = role === 'ADMIN';
  const contains = { contains: q, mode: 'insensitive' };

  const [projects, users, tasks] = await Promise.all([
    prisma.project.findMany({
      where: {
        AND: [
          isAdmin ? {} : { OR: [{ visibility: 'PUBLIC' }, { members: { some: { userId } } }] },
          { OR: [{ title: contains }, { category: contains }, { description: contains }] },
        ],
      },
      select: { id: true, title: true, category: true, status: true, _count: { select: { members: true } } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit * 3,
    }),
    prisma.user.findMany({
      where: {
        role: { not: 'ADMIN' },
        OR: [{ name: contains }, { skills: { some: { skill: { name: contains } } } }],
      },
      select: {
        id: true,
        name: true,
        role: true,
        skills: { select: { skill: { select: { name: true } } }, take: 3 },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: limit,
    }),
    prisma.task.findMany({
      where: {
        title: contains,
        ...(isAdmin ? {} : { project: { members: { some: { userId } } } }),
      },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        project: { select: { id: true, title: true } },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit,
    }),
  ]);

  res.json({
    success: true,
    data: {
      // title matches first, then category/description matches
      projects: projects
        .map(({ _count, ...p }) => ({ ...p, memberCount: _count.members }))
        .sort((a, b) => Number(b.title.toLowerCase().includes(q.toLowerCase())) - Number(a.title.toLowerCase().includes(q.toLowerCase())))
        .slice(0, limit),
      users: users.map((u) => ({ ...u, skills: u.skills.map((s) => s.skill.name) })),
      tasks,
    },
  });
});

module.exports = { search };
