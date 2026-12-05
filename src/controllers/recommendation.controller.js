const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const { calculateMatch } = require('../utils/matching');
const { PROFICIENCY_RANK } = require('../utils/stats');

const ACTIVE = ['OPEN', 'IN_PROGRESS'];
const PROJECT_LIMIT = 6;
const PEOPLE_PER_PROJECT = 4;

const skillSelect = { id: true, name: true, category: true };

// Public, active projects the user is not part of, ranked by how many required skills they have.
async function recommendProjects(userId) {
  const mySkills = await prisma.userSkill.findMany({ where: { userId }, select: { skillId: true } });
  const mySkillIds = mySkills.map((s) => s.skillId);
  if (!mySkillIds.length) return { needsSkills: true, projects: [] };

  const projects = await prisma.project.findMany({
    where: {
      visibility: 'PUBLIC',
      status: { in: ACTIVE },
      members: { none: { userId } },
      skills: { some: { skillId: { in: mySkillIds } } },
    },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      status: true,
      leader: { select: { id: true, name: true } },
      skills: { select: { requiredLevel: true, skill: { select: skillSelect } } },
      _count: { select: { members: true } },
      joinRequests: { where: { userId }, select: { status: true } },
    },
    take: 100,
  });

  const ranked = projects
    .map(({ _count, joinRequests, ...p }) => ({
      ...p,
      memberCount: _count.members,
      joinRequestStatus: joinRequests[0]?.status ?? null,
      match: calculateMatch(p.skills.map((s) => s.skill), mySkillIds),
    }))
    .sort((a, b) => b.match.score - a.match.score || b.match.matchedCount - a.match.matchedCount || a.id - b.id)
    .slice(0, PROJECT_LIMIT);

  return { needsSkills: false, projects: ranked };
}

// For each active project the user leads: the required skills nobody on the team covers yet,
// and the people outside the team who cover most of those missing skills.
async function recommendForLeader(userId) {
  const projects = await prisma.project.findMany({
    where: { leaderId: userId, status: { in: ACTIVE } },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      title: true,
      status: true,
      skills: { select: { requiredLevel: true, skill: { select: { id: true, name: true } } } },
      members: { select: { userId: true, user: { select: { skills: { select: { skillId: true, proficiency: true } } } } } },
      joinRequests: { where: { status: 'PENDING' }, select: { id: true } },
    },
  });

  const result = [];
  for (const p of projects) {
    const missing = p.skills
      .filter(
        ({ skill, requiredLevel }) =>
          !p.members.some((m) =>
            m.user.skills.some(
              (s) => s.skillId === skill.id && PROFICIENCY_RANK[s.proficiency] >= PROFICIENCY_RANK[requiredLevel]
            )
          )
      )
      .map(({ skill, requiredLevel }) => ({ ...skill, requiredLevel }));

    let people = [];
    if (missing.length) {
      const users = await prisma.user.findMany({
        where: {
          role: { not: 'ADMIN' },
          id: { notIn: p.members.map((m) => m.userId) },
          skills: { some: { skillId: { in: missing.map((s) => s.id) } } },
        },
        select: {
          id: true,
          name: true,
          availability: true,
          skills: { select: { proficiency: true, skill: { select: skillSelect } } },
        },
        take: 50,
      });
      people = users
        .map((u) => {
          const covers = missing.filter((m) => u.skills.some((s) => s.skill.id === m.id)).map((m) => m.name);
          return {
            id: u.id,
            name: u.name,
            availability: u.availability,
            covers,
            match: calculateMatch(p.skills.map((s) => s.skill), u.skills.map((s) => s.skill.id)),
          };
        })
        .sort((a, b) => b.covers.length - a.covers.length || b.match.score - a.match.score || a.name.localeCompare(b.name))
        .slice(0, PEOPLE_PER_PROJECT);
    }

    result.push({
      project: { id: p.id, title: p.title, status: p.status },
      requiredCount: p.skills.length,
      missingSkills: missing,
      pendingJoinRequests: p.joinRequests.length,
      people,
    });
  }
  // projects with the most missing skills first
  return result.sort((a, b) => b.missingSkills.length - a.missingSkills.length);
}

// GET /users/me/recommendations
const getMyRecommendations = asyncHandler(async (req, res) => {
  const { id, role } = req.user;
  const [member, leader] = await Promise.all([
    role === 'ADMIN' ? { needsSkills: false, projects: [] } : recommendProjects(id),
    recommendForLeader(id), // members can lead too, after a leadership transfer
  ]);
  res.json({ success: true, data: { ...member, leader } });
});

module.exports = { getMyRecommendations };
