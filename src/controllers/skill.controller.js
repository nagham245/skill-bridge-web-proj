const { z } = require('zod');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');

const listQuery = z.object({
  category: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
});

const createSchema = z.object({
  name: z.string().trim().min(1).max(50),
  category: z.string().trim().min(1).max(50).optional(),
});

const listSkills = asyncHandler(async (req, res) => {
  const { category, search } = listQuery.parse(req.query);

  const skills = await prisma.skill.findMany({
    where: {
      ...(category && { category: { equals: category, mode: 'insensitive' } }),
      ...(search && { name: { contains: search, mode: 'insensitive' } }),
    },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  });

  res.json({ success: true, data: { skills } });
});

const createSkill = asyncHandler(async (req, res) => {
  const data = createSchema.parse(req.body ?? {});
  const skill = await prisma.skill.create({ data });
  res.status(201).json({ success: true, data: { skill } });
});

module.exports = { listSkills, createSkill };