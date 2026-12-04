const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const AVAILABILITY = ['FULL_TIME', 'PART_TIME', 'WEEKENDS', 'FLEXIBLE'];
const PROFICIENCY = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

// Public view of a user: no email, no password hash
const publicSelect = {
  id: true,
  name: true,
  role: true,
  bio: true,
  availability: true,
  interests: true,
  createdAt: true,
  skills: {
    select: {
      proficiency: true,
      skill: { select: { id: true, name: true, category: true } },
    },
  },
};

const ownSelect = { ...publicSelect, email: true };

const idParam = z.object({ id: z.coerce.number().int().positive().max(2147483647) });
const skillParam = z.object({ skillId: z.coerce.number().int().positive().max(2147483647) });

const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    availability: z.enum(AVAILABILITY).nullable().optional(),
    interests: z
      .array(z.string().trim().toLowerCase().min(1).max(40))
      .max(15)
      .optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update',
  });

const proficiencySchema = z.object({
  proficiency: z.enum(PROFICIENCY).default('BEGINNER'),
});

const memberQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().min(1).optional(),
  availability: z.enum(AVAILABILITY).optional(),
  interest: z.string().trim().toLowerCase().min(1).optional(),
  skills: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',').map((x) => Number(x.trim())) : []))
    .pipe(z.array(z.number().int().positive().max(2147483647)).max(10)),
});

const getMyProfile = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: ownSelect,
  });
  res.json({ success: true, data: { user } });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const data = profileSchema.parse(req.body ?? {});
  if (data.interests) data.interests = [...new Set(data.interests)];

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data,
    select: ownSelect,
  });
  res.json({ success: true, data: { user } });
});

const setMySkill = asyncHandler(async (req, res) => {
  const { skillId } = skillParam.parse(req.params);
  const { proficiency } = proficiencySchema.parse(req.body ?? {});

  const skill = await prisma.skill.findUnique({ where: { id: skillId } });
  if (!skill) throw new ApiError(404, 'Skill not found');

  const userSkill = await prisma.userSkill.upsert({
    where: { userId_skillId: { userId: req.user.id, skillId } },
    update: { proficiency },
    create: { userId: req.user.id, skillId, proficiency },
    select: {
      proficiency: true,
      skill: { select: { id: true, name: true, category: true } },
    },
  });

  res.json({ success: true, data: { userSkill } });
});

const removeMySkill = asyncHandler(async (req, res) => {
  const { skillId } = skillParam.parse(req.params);

  await prisma.userSkill.delete({
    where: { userId_skillId: { userId: req.user.id, skillId } },
  });

  res.json({ success: true, message: 'Skill removed' });
});

const listMembers = asyncHandler(async (req, res) => {
  const { page, limit, search, availability, interest, skills } = memberQuery.parse(req.query);

  const where = {
    role: { not: 'ADMIN' },
    id: { not: req.user.id },
    ...(availability && { availability }),
    ...(interest && { interests: { has: interest } }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { bio: { contains: search, mode: 'insensitive' } },
      ],
    }),
    // the member must have ALL of the selected skills
    ...(skills.length && {
      AND: skills.map((skillId) => ({ skills: { some: { skillId } } })),
    }),
  };

  const [members, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: publicSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  res.json({
    success: true,
    data: { members },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getMember = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);

  const user = await prisma.user.findFirst({
    where: { id, role: { not: 'ADMIN' } },
    select: publicSelect,
  });
  if (!user) throw new ApiError(404, 'User not found');

  res.json({ success: true, data: { user } });
});

module.exports = {
  getMyProfile,
  updateMyProfile,
  setMySkill,
  removeMySkill,
  listMembers,
  getMember,
};