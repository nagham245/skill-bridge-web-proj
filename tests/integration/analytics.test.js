const { prisma, resetDb, createUser, loginAs, userWithAgent, createSkills, createProject, addMember } = require('../helpers');

const DAY = 86400000;
let leader, leaderAgent, project, member, memberAgent, skills;

beforeEach(async () => {
  await resetDb();
  skills = await createSkills(['Python', 'SQL']);
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  project = await createProject(leaderAgent, {
    title: 'Analytics project',
    skills: [{ skillId: skills[0].id, requiredLevel: 'INTERMEDIATE' }, { skillId: skills[1].id }],
  });
  ({ user: member, agent: memberAgent } = await userWithAgent({ name: 'Mia' }));
  await addMember(project.id, member.id);
  await prisma.userSkill.create({ data: { userId: member.id, skillId: skills[0].id, proficiency: 'ADVANCED' } });

  const t = (data) => prisma.task.create({ data: { projectId: project.id, title: 'task', ...data } });
  await t({ status: 'DONE', assignedToId: member.id });
  await t({ status: 'IN_PROGRESS', assignedToId: member.id, deadline: new Date(Date.now() - DAY) }); // overdue
  await t({ status: 'TODO', assignedToId: member.id, deadline: new Date(Date.now() + 2 * DAY), priority: 'HIGH' });
  await t({ status: 'TODO' }); // unassigned
  await prisma.message.create({ data: { projectId: project.id, senderId: leader.id, content: 'hi' } });
});
afterAll(() => prisma.$disconnect());

describe('GET /analytics/me (member dashboard)', () => {
  test('summarises my tasks, projects, invitations and notifications', async () => {
    await prisma.notification.create({ data: { userId: member.id, type: 'MESSAGE', message: 'x' } });
    const res = await memberAgent.get('/api/v1/analytics/me');
    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toEqual({
      total: 3,
      byStatus: { TODO: 1, IN_PROGRESS: 1, DONE: 1 },
      overdue: 1,
      dueNext7Days: 1,
      completionRate: 33.3,
    });
    expect(res.body.data.upcomingTasks).toHaveLength(2);
    expect(res.body.data.upcomingTasks[0].project).toEqual({ id: project.id, title: 'Analytics project' });
    expect(res.body.data.projects).toEqual({ memberOf: 1, leading: 0 });
    expect(res.body.data.pendingInvitations).toBe(0);
    expect(res.body.data.unreadNotifications).toBe(1);
  });

  test('works for a new user with no data', async () => {
    const { agent } = await userWithAgent();
    const res = await agent.get('/api/v1/analytics/me');
    expect(res.body.data.tasks.completionRate).toBe(0);
  });
});

describe('GET /analytics/projects (leader overview)', () => {
  test('shows progress for each project I lead', async () => {
    const res = await leaderAgent.get('/api/v1/analytics/projects');
    expect(res.body.data.summary).toEqual({ projects: 1, tasks: 4, overdueTasks: 1, completionRate: 25 });
    expect(res.body.data.projects[0]).toMatchObject({
      id: project.id,
      memberCount: 2,
      tasks: { total: 4, byStatus: { TODO: 2, IN_PROGRESS: 1, DONE: 1 }, overdue: 1, completionRate: 25 },
    });
    const mine = await memberAgent.get('/api/v1/analytics/projects');
    expect(mine.body.data.projects).toHaveLength(0);
  });
});

describe('GET /projects/:id/analytics', () => {
  test('the leader gets progress, skill coverage and team performance', async () => {
    const res = await leaderAgent.get(`/api/v1/projects/${project.id}/analytics`);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.tasks).toMatchObject({ total: 4, overdue: 1, unassigned: 1, completionRate: 25, byPriority: { LOW: 0, MEDIUM: 3, HIGH: 1 } });
    expect(d.skills).toMatchObject({ required: 2, covered: 1, coverageRate: 50 });
    expect(d.skills.details.find((s) => s.name === 'Python').coveredBy).toEqual([{ id: member.id, name: 'Mia' }]);
    expect(d.activity).toEqual({ messages: 1, messagesLast7Days: 1, attachments: 0 });
    expect(d.team.performance.find((p) => p.userId === member.id)).toMatchObject({
      assigned: 3,
      overdue: 1,
      completionRate: 33.3,
    });
    expect(d.invitations).toEqual({ PENDING: 0, ACCEPTED: 0, REJECTED: 0, CANCELLED: 0 });
  });

  test('members see project progress but not per-member performance', async () => {
    const res = await memberAgent.get(`/api/v1/projects/${project.id}/analytics`);
    expect(res.status).toBe(200);
    expect(res.body.data.tasks.total).toBe(4);
    expect(res.body.data.team.performance).toBeUndefined();
    expect(res.body.data.invitations).toBeUndefined();
  });

  test('outsiders are refused', async () => {
    const outsider = await loginAs(await createUser());
    expect((await outsider.get(`/api/v1/projects/${project.id}/analytics`)).status).toBe(403);
  });
});

describe('GET /admin/stats', () => {
  test('returns platform-wide totals for admins only', async () => {
    const { agent: admin } = await userWithAgent({ role: 'ADMIN' });
    const res = await admin.get('/api/v1/admin/stats');
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.users).toMatchObject({ total: 3, byRole: { ADMIN: 1, LEADER: 1, MEMBER: 1 } });
    expect(d.projects).toMatchObject({ total: 1, byStatus: { OPEN: 1 }, byVisibility: { PUBLIC: 1, PRIVATE: 0 } });
    expect(d.tasks).toMatchObject({ total: 4, overdue: 1, completionRate: 25 });
    expect(d.messages.total).toBe(1);
    expect(d.attachments).toEqual({ total: 0, totalSizeBytes: 0 });
    expect(d.skills.total).toBe(2);
    expect(d.skills.mostRequiredByProjects).toHaveLength(2);
    expect(d.skills.mostCommonAmongUsers).toEqual([{ skillId: skills[0].id, name: 'Python', count: 1 }]);

    expect((await leaderAgent.get('/api/v1/admin/stats')).status).toBe(403);
    expect((await memberAgent.get('/api/v1/admin/stats')).status).toBe(403);
  });
});
