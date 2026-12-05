const { prisma, resetDb, createUser, loginAs, userWithAgent, createSkills, createProject, addMember } = require('../helpers');

let skills;
beforeEach(async () => {
  await resetDb();
  skills = await createSkills(['Python', 'Machine Learning', 'SQL', 'Teamwork']);
});
afterAll(() => prisma.$disconnect());

const requiredSkills = () => skills.map((s) => ({ skillId: s.id }));

describe('project creation and permissions', () => {
  test('a LEADER creates a project and becomes its LEADER member', async () => {
    const { user, agent } = await userWithAgent({ role: 'LEADER' });
    const project = await createProject(agent, { category: 'AI', skills: requiredSkills() });
    expect(project).toMatchObject({ category: 'AI', status: 'OPEN', visibility: 'PUBLIC', memberCount: 1 });
    expect(project.leader).toEqual({ id: user.id, name: user.name });
    const member = await prisma.projectMember.findFirst({ where: { projectId: project.id } });
    expect(member).toMatchObject({ userId: user.id, projectRole: 'LEADER' });
  });

  test('a MEMBER cannot create projects', async () => {
    const { agent } = await userWithAgent({ role: 'MEMBER' });
    const res = await agent.post('/api/v1/projects').send({ title: 'Nope', description: 'Should not be created' });
    expect(res.status).toBe(403);
  });

  test('rejects unknown or duplicate skills and invalid fields', async () => {
    const { agent } = await userWithAgent({ role: 'LEADER' });
    const base = { title: 'Valid title', description: 'Valid description here' };
    expect((await agent.post('/api/v1/projects').send({ ...base, skills: [{ skillId: 999 }] })).status).toBe(400);
    expect(
      (await agent.post('/api/v1/projects').send({ ...base, skills: [{ skillId: skills[0].id }, { skillId: skills[0].id }] }))
        .status
    ).toBe(400);
    expect((await agent.post('/api/v1/projects').send({ ...base, leaderId: 5 })).status).toBe(400);
  });

  test('only the leader or an admin can update or delete', async () => {
    const { agent: leader } = await userWithAgent({ role: 'LEADER' });
    const project = await createProject(leader);
    const { user: m, agent: member } = await userWithAgent();
    await addMember(project.id, m.id);
    const { agent: admin } = await userWithAgent({ role: 'ADMIN' });

    expect((await member.patch(`/api/v1/projects/${project.id}`).send({ title: 'Hacked' })).status).toBe(403);
    expect((await member.delete(`/api/v1/projects/${project.id}`)).status).toBe(403);

    const upd = await leader
      .patch(`/api/v1/projects/${project.id}`)
      .send({ status: 'IN_PROGRESS', skills: [{ skillId: skills[2].id, requiredLevel: 'ADVANCED' }] });
    expect(upd.status).toBe(200);
    expect(upd.body.data.project.status).toBe('IN_PROGRESS');
    expect(upd.body.data.project.skills).toEqual([
      { requiredLevel: 'ADVANCED', skill: { id: skills[2].id, name: 'SQL', category: null } },
    ]);

    expect((await admin.patch(`/api/v1/projects/${project.id}`).send({ visibility: 'PRIVATE' })).status).toBe(200);
    expect((await admin.delete(`/api/v1/projects/${project.id}`)).status).toBe(200);
    expect((await leader.get(`/api/v1/projects/${project.id}`)).status).toBe(404);
  });
});

describe('listing, visibility and matching', () => {
  test('lists with filters, pagination and the viewer match score', async () => {
    const { agent: leader } = await userWithAgent({ role: 'LEADER' });
    await createProject(leader, { title: 'ML project', category: 'AI', skills: requiredSkills() });
    await createProject(leader, { title: 'Other thing', category: 'Web' });

    const viewer = await createUser();
    await prisma.userSkill.createMany({
      data: skills.slice(0, 3).map((s) => ({ userId: viewer.id, skillId: s.id })),
    });
    const agent = await loginAs(viewer);

    const res = await agent.get(`/api/v1/projects?skills=${skills[0].id}&category=ai&search=ml&status=OPEN`);
    expect(res.status).toBe(200);
    expect(res.body.data.projects).toHaveLength(1);
    expect(res.body.data.projects[0].match).toMatchObject({ score: 75, explanation: '3 of 4 required skills matched' });

    const page = await agent.get('/api/v1/projects?limit=1&page=2');
    expect(page.body.pagination).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
  });

  test('private projects are hidden from outsiders but visible to members and admins', async () => {
    const { agent: leader } = await userWithAgent({ role: 'LEADER' });
    const project = await createProject(leader, { visibility: 'PRIVATE' });
    const { agent: outsider } = await userWithAgent();
    const { user: m, agent: member } = await userWithAgent();
    await addMember(project.id, m.id);
    const { agent: admin } = await userWithAgent({ role: 'ADMIN' });

    expect((await outsider.get(`/api/v1/projects/${project.id}`)).status).toBe(404);
    expect((await outsider.get('/api/v1/projects')).body.data.projects).toHaveLength(0);
    expect((await outsider.get(`/api/v1/projects/${project.id}/members`)).status).toBe(404);

    const asMember = await member.get(`/api/v1/projects/${project.id}`);
    expect(asMember.status).toBe(200);
    expect(asMember.body.data.project.viewer).toEqual({ projectRole: 'MEMBER', canManage: false, joinRequest: null });

    expect((await admin.get(`/api/v1/projects/${project.id}`)).body.data.project.viewer.canManage).toBe(true);
    expect((await member.get('/api/v1/projects?mine=true')).body.data.projects).toHaveLength(1);
  });

  test('candidates are ranked by score for the leader only, excluding members and admins', async () => {
    const { agent: leader } = await userWithAgent({ role: 'LEADER' });
    const project = await createProject(leader, { skills: requiredSkills() });
    const strong = await createUser({ name: 'Strong' });
    const weak = await createUser({ name: 'Weak' });
    const member = await createUser({ name: 'Already in' });
    const admin = await createUser({ role: 'ADMIN' });
    await addMember(project.id, member.id);
    await prisma.userSkill.createMany({
      data: [
        ...skills.slice(0, 3).map((s) => ({ userId: strong.id, skillId: s.id })),
        { userId: weak.id, skillId: skills[0].id },
        { userId: member.id, skillId: skills[0].id },
        { userId: admin.id, skillId: skills[0].id },
      ],
    });

    const res = await leader.get(`/api/v1/projects/${project.id}/candidates`);
    expect(res.body.data.candidates.map((c) => [c.name, c.match.score])).toEqual([
      ['Strong', 75],
      ['Weak', 25],
    ]);
    const filtered = await leader.get(`/api/v1/projects/${project.id}/candidates?minScore=50`);
    expect(filtered.body.data.candidates).toHaveLength(1);

    const outsider = await loginAs(weak);
    expect((await outsider.get(`/api/v1/projects/${project.id}/candidates`)).status).toBe(403);
  });
});
