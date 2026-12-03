const { prisma, resetDb, createUser, userWithAgent, createProject } = require('../helpers');

let admin, adminAgent;
beforeEach(async () => {
  await resetDb();
  ({ user: admin, agent: adminAgent } = await userWithAgent({ role: 'ADMIN' }));
});
afterAll(() => prisma.$disconnect());

describe('admin user management', () => {
  test('lists users with role filter, search and pagination', async () => {
    await createUser({ role: 'LEADER', name: 'Lea' });
    await createUser({ name: 'Max' });
    const res = await adminAgent.get('/api/v1/admin/users?role=LEADER');
    expect(res.body.data.users.map((u) => u.name)).toEqual(['Lea']);
    expect((await adminAgent.get('/api/v1/admin/users?search=max')).body.data.users).toHaveLength(1);
    expect((await adminAgent.get('/api/v1/admin/users?limit=2')).body.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
  });

  test('changes roles but never its own', async () => {
    const user = await createUser();
    const res = await adminAgent.patch(`/api/v1/admin/users/${user.id}/role`).send({ role: 'LEADER' });
    expect(res.body.data.user.role).toBe('LEADER');
    expect((await adminAgent.patch(`/api/v1/admin/users/${admin.id}/role`).send({ role: 'MEMBER' })).status).toBe(400);
    expect((await adminAgent.patch(`/api/v1/admin/users/999999/role`).send({ role: 'MEMBER' })).status).toBe(404);
  });

  test('refuses to delete a project leader, itself, or a missing user; deletes others', async () => {
    const { agent: leaderAgent, user: leader } = await userWithAgent({ role: 'LEADER' });
    await createProject(leaderAgent);
    const res = await adminAgent.delete(`/api/v1/admin/users/${leader.id}`);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/leads 1 project/);
    expect(await prisma.project.count()).toBe(1);

    expect((await adminAgent.delete(`/api/v1/admin/users/${admin.id}`)).status).toBe(400);
    expect((await adminAgent.delete('/api/v1/admin/users/999999')).status).toBe(404);

    const plain = await createUser();
    expect((await adminAgent.delete(`/api/v1/admin/users/${plain.id}`)).status).toBe(200);
  });

  test('non-admins are refused every admin route', async () => {
    const { agent } = await userWithAgent({ role: 'LEADER' });
    expect((await agent.get('/api/v1/admin/users')).status).toBe(403);
    expect((await agent.patch(`/api/v1/admin/users/${admin.id}/role`).send({ role: 'MEMBER' })).status).toBe(403);
    expect((await agent.delete(`/api/v1/admin/users/${admin.id}`)).status).toBe(403);
  });
});
