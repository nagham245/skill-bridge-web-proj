const { prisma, resetDb, createUser, loginAs, userWithAgent, createSkills } = require('../helpers');

let skills;
beforeEach(async () => {
  await resetDb();
  skills = await createSkills(['Python', 'SQL', 'React']);
});
afterAll(() => prisma.$disconnect());

describe('profile and skills', () => {
  test('updates own profile and normalises interests', async () => {
    const { agent } = await userWithAgent();
    const res = await agent
      .patch('/api/v1/users/me')
      .send({ bio: 'Hello', availability: 'PART_TIME', interests: ['AI', 'ai', 'Web'] });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ bio: 'Hello', availability: 'PART_TIME', interests: ['ai', 'web'] });
  });

  test('rejects unknown fields, invalid availability and empty updates', async () => {
    const { agent } = await userWithAgent();
    expect((await agent.patch('/api/v1/users/me').send({ role: 'ADMIN' })).status).toBe(400);
    expect((await agent.patch('/api/v1/users/me').send({ availability: 'SOMETIMES' })).status).toBe(400);
    expect((await agent.patch('/api/v1/users/me').send({})).status).toBe(400);
  });

  test('adds, updates and removes a skill with proficiency', async () => {
    const { agent } = await userWithAgent();
    const add = await agent.put(`/api/v1/users/me/skills/${skills[0].id}`).send({ proficiency: 'INTERMEDIATE' });
    expect(add.status).toBe(200);
    expect(add.body.data.userSkill.proficiency).toBe('INTERMEDIATE');

    await agent.put(`/api/v1/users/me/skills/${skills[0].id}`).send({ proficiency: 'ADVANCED' });
    const me = await agent.get('/api/v1/users/me');
    expect(me.body.data.user.skills).toEqual([
      { proficiency: 'ADVANCED', skill: { id: skills[0].id, name: 'Python', category: null } },
    ]);

    expect((await agent.delete(`/api/v1/users/me/skills/${skills[0].id}`)).status).toBe(200);
    expect((await agent.delete(`/api/v1/users/me/skills/${skills[0].id}`)).status).toBe(404);
    expect((await agent.put('/api/v1/users/me/skills/9999').send({})).status).toBe(404);
  });
});

describe('explore members', () => {
  test('filters by skills (all required), availability, interest and search; hides admins and self', async () => {
    const viewer = await createUser();
    await createUser({ role: 'ADMIN', name: 'Hidden admin' });
    const match = await createUser({ name: 'Py Dev', availability: 'PART_TIME', interests: ['ai'] });
    const partial = await createUser({ name: 'Only Py', availability: 'PART_TIME', interests: ['ai'] });
    await prisma.userSkill.createMany({
      data: [
        { userId: match.id, skillId: skills[0].id },
        { userId: match.id, skillId: skills[1].id },
        { userId: partial.id, skillId: skills[0].id },
      ],
    });
    const agent = await loginAs(viewer);

    const all = await agent.get('/api/v1/users');
    expect(all.body.data.members.map((m) => m.name).sort()).toEqual(['Only Py', 'Py Dev']);
    expect(all.body.data.members[0].email).toBeUndefined();

    const res = await agent.get(`/api/v1/users?skills=${skills[0].id},${skills[1].id}&availability=PART_TIME&interest=AI`);
    expect(res.body.data.members.map((m) => m.id)).toEqual([match.id]);
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });

    const search = await agent.get('/api/v1/users?search=only');
    expect(search.body.data.members.map((m) => m.id)).toEqual([partial.id]);
  });

  test('paginates', async () => {
    const viewer = await createUser();
    for (let i = 0; i < 3; i += 1) await createUser();
    const agent = await loginAs(viewer);
    const res = await agent.get('/api/v1/users?page=2&limit=2');
    expect(res.body.data.members).toHaveLength(1);
    expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  test('a public profile is visible, an admin profile is not', async () => {
    const { agent } = await userWithAgent();
    const other = await createUser();
    const admin = await createUser({ role: 'ADMIN' });
    expect((await agent.get(`/api/v1/users/${other.id}`)).status).toBe(200);
    expect((await agent.get(`/api/v1/users/${admin.id}`)).status).toBe(404);
  });

  test('requires authentication', async () => {
    const { request, app } = require('../helpers');
    expect((await request(app).get('/api/v1/users')).status).toBe(401);
  });
});

describe('skills catalogue', () => {
  test('anyone signed in can list; only admins can add', async () => {
    const { agent } = await userWithAgent({ role: 'LEADER' });
    const list = await agent.get('/api/v1/skills?search=py');
    expect(list.body.data.skills.map((s) => s.name)).toEqual(['Python']);
    expect((await agent.post('/api/v1/skills').send({ name: 'Rust' })).status).toBe(403);

    const { agent: admin } = await userWithAgent({ role: 'ADMIN' });
    expect((await admin.post('/api/v1/skills').send({ name: 'Rust', category: 'Programming' })).status).toBe(201);
    expect((await admin.post('/api/v1/skills').send({ name: 'Rust' })).status).toBe(409);
  });
});
