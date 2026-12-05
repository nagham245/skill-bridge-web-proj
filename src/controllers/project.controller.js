const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateMatch } = require('../utils/matching');
const cloudinary = require('../config/cloudinary');

const STATUS = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'];
const VISIBILITY = ['PUBLIC', 'PRIVATE'];
const PROFICIENCY = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

const idParam = z.object({ id: z.coerce.number().int().positive().max(2147483647) });

const requiredSkillSchema = z.object({
  skillId: z.number().int().positive().max(2147483647),
  requiredLevel: z.enum(PROFICIENCY).default('BEGINNER'),
});

const skillsArray = z
  .array(requiredSkillSchema)
  .max(15)
  .refine((arr) => new Set(arr.map((s) => s.skillId)).size === arr.length, {
    message: 'Duplicate skills are not allowed',
  });

const title = z.string().trim().min(3).max(120);
const description = z.string().trim().min(10).max(2000);
const category = z.string().trim().min(1).max(50);

const createSchema = z
  .object({
    title,
    description,
    category: category.optional(),
    visibility: z.enum(VISIBILITY).default('PUBLIC'),
    skills: skillsArray.default([]),
  })
  .strict();

const updateSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    category: category.nullable().optional(),
    status: z.enum(STATUS).optional(),
    visibility: z.enum(VISIBILITY).optional(),
    skills: skillsArray.optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update',
  });

const csvIds = z
  .string()
  .optional()
  .transform((s) => (s ? s.split(',').map((x) => Number(x.trim())) : []))
  .pipe(z.array(z.number().int().positive().max(2147483647)).max(10));

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  status: z.enum(STATUS).optional(),
  skills: csvIds,
  mine: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const candidatesQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  minScore: z.coerce.number().min(0).max(100).default(0),
});

const skillSelect = { id: true, name: true, category: true };

const projectSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  status: true,
  visibility: true,
  createdAt: true,
  updatedAt: true,
  leader: { select: { id: true, name: true } },
  skills: { select: { requiredLevel: true, skill: { select: skillSelect } } },
  _count: { select: { members: true } },
};

// helpers

const getUserSkillIds = async (userId) => {
  const rows = await prisma.userSkill.findMany({
    where: { userId },
    select: { skillId: true },
  });
  return rows.map((r) => r.skillId);
};

const withMatch = (project, userSkillIds) => {
  const { _count, ...rest } = project;
  return {
    ...rest,
    memberCount: _count.members,
    match: calculateMatch(
      project.skills.map((s) => s.skill),
      userSkillIds
    ),
  };
};

const canManage = (project, user) => user.role === 'ADMIN' || project.leaderId === user.id;

const assertCanManage = (project, user) => {
  if (!canManage(project, user)) {
    throw new ApiError(403, 'Only the project leader can do this');
  }
};

const assertSkillsExist = async (skills) => {
  if (!skills.length) return;
  const ids = skills.map((s) => s.skillId);
  const found = await prisma.skill.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw new ApiError(400, 'One or more skills do not exist');
};

// handlers

const createProject = asyncHandler(async (req, res) => {
  const { skills, ...data } = createSchema.parse(req.body ?? {});
  await assertSkillsExist(skills);

  const project = await prisma.project.create({
    data: {
      ...data,
      leaderId: req.user.id,
      skills: { create: skills },
      members: { create: { userId: req.user.id, projectRole: 'LEADER' } },
    },
    select: projectSelect,
  });

  const userSkillIds = await getUserSkillIds(req.user.id);
  res.status(201).json({ success: true, data: { project: withMatch(project, userSkillIds) } });
});

const listProjects = asyncHandler(async (req, res) => {
  const { page, limit, search, category: cat, status, skills, mine } = listQuery.parse(req.query);

  const and = [];

  // non-admins see public projects plus private ones they belong to
  if (req.user.role !== 'ADMIN') {
    and.push({
      OR: [{ visibility: 'PUBLIC' }, { members: { some: { userId: req.user.id } } }],
    });
  }
  if (mine) and.push({ members: { some: { userId: req.user.id } } });
  if (status) and.push({ status });
  if (cat) and.push({ category: { equals: cat, mode: 'insensitive' } });
  if (search) {
    and.push({
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ],
    });
  }
  // projects that require at least one of the selected skills
  if (skills.length) and.push({ skills: { some: { skillId: { in: skills } } } });

  const where = and.length ? { AND: and } : {};

  const [projects, total, userSkillIds] = await Promise.all([
    prisma.project.findMany({
      where,
      select: projectSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.project.count({ where }),
    getUserSkillIds(req.user.id),
  ]);

  res.json({
    success: true,
    data: { projects: projects.map((p) => withMatch(p, userSkillIds)) },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getProject = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);

  const project = await prisma.project.findUnique({
    where: { id },
    select: {
      ...projectSelect,
      leaderId: true,
      members: {
        select: {
          projectRole: true,
          joinedAt: true,
          user: { select: { id: true, name: true } },
        },
      },
    },
  });

  const membership = project?.members.find((m) => m.user.id === req.user.id);
  const visible =
    project && (project.visibility === 'PUBLIC' || req.user.role === 'ADMIN' || membership);

  // private projects look like they don't exist to outsiders
  if (!visible) throw new ApiError(404, 'Project not found');

  const [userSkillIds, joinRequest] = await Promise.all([
    getUserSkillIds(req.user.id),
    membership
      ? null
      : prisma.joinRequest.findUnique({
          where: { projectId_userId: { projectId: id, userId: req.user.id } },
          select: { id: true, status: true, createdAt: true },
        }),
  ]);
  const { leaderId, ...rest } = project;

  res.json({
    success: true,
    data: {
      project: {
        ...withMatch(rest, userSkillIds),
        viewer: {
          projectRole: membership?.projectRole ?? null,
          canManage: canManage(project, req.user),
          joinRequest,
        },
      },
    },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);

  const existing = await prisma.project.findUnique({
    where: { id },
    select: { id: true, leaderId: true },
  });
  if (!existing) throw new ApiError(404, 'Project not found');
  assertCanManage(existing, req.user);

  const { skills, ...data } = updateSchema.parse(req.body ?? {});
  if (skills) await assertSkillsExist(skills);

  const project = await prisma.$transaction(async (tx) => {
    if (skills) {
      await tx.projectSkill.deleteMany({ where: { projectId: id } });
      await tx.projectSkill.createMany({
        data: skills.map((s) => ({ projectId: id, ...s })),
      });
    }
    return tx.project.update({ where: { id }, data, select: projectSelect });
  });

  const userSkillIds = await getUserSkillIds(req.user.id);
  res.json({ success: true, data: { project: withMatch(project, userSkillIds) } });
});

const deleteProject = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);

  const existing = await prisma.project.findUnique({
    where: { id },
    select: { id: true, leaderId: true },
  });
  if (!existing) throw new ApiError(404, 'Project not found');
  assertCanManage(existing, req.user);

  const files = await prisma.attachment.findMany({
    where: { projectId: id },
    select: { publicId: true, resourceType: true },
  });

  await prisma.project.delete({ where: { id } });

  // the database rows are gone with the project; remove the stored files too (best-effort)
  await Promise.all(
    files.map((f) =>
      cloudinary.uploader
        .destroy(f.publicId, { resource_type: f.resourceType })
        .catch((err) => console.error('Cloudinary delete failed:', err.message))
    )
  );

  res.json({ success: true, message: 'Project deleted' });
});

const getCandidates = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { page, limit, minScore } = candidatesQuery.parse(req.query);

  const project = await prisma.project.findUnique({
    where: { id },
    select: {
      id: true,
      leaderId: true,
      skills: { select: { skill: { select: { id: true, name: true } } } },
      members: { select: { userId: true } },
    },
  });
  if (!project) throw new ApiError(404, 'Project not found');
  assertCanManage(project, req.user);

  const required = project.skills.map((s) => s.skill);
  if (!required.length) {
    throw new ApiError(400, 'Add required skills to this project to get suggestions');
  }

  const users = await prisma.user.findMany({
    where: {
      role: { not: 'ADMIN' },
      id: { notIn: project.members.map((m) => m.userId) },
      skills: { some: { skillId: { in: required.map((s) => s.id) } } },
    },
    select: {
      id: true,
      name: true,
      bio: true,
      availability: true,
      interests: true,
      skills: { select: { proficiency: true, skill: { select: skillSelect } } },
    },
  });

  const ranked = users
    .map((u) => ({
      ...u,
      match: calculateMatch(
        required,
        u.skills.map((s) => s.skill.id)
      ),
    }))
    .filter((u) => u.match.score >= minScore)
    .sort((a, b) => b.match.score - a.match.score || a.name.localeCompare(b.name));

  const total = ranked.length;
  const candidates = ranked.slice((page - 1) * limit, page * limit);

  res.json({
    success: true,
    data: { candidates },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

module.exports = {
  createProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
  getCandidates,
};