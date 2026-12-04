const { prisma, resetDb, createUser, loginAs, userWithAgent, createProject, addMember } = require('../helpers');

let leaderAgent, project, member, memberAgent;
beforeEach(async () => {
  await resetDb();
  ({ agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  project = await createProject(leaderAgent, { title: 'Chat project' });
  ({ user: member, agent: memberAgent } = await userWithAgent());
  await addMember(project.id, member.id);
});
afterAll(() => prisma.$disconnect());

describe('project messages', () => {
  test('members post and read messages, oldest first with cursor pagination', async () => {
    for (const content of ['one', 'two', 'three']) {
      expect((await leaderAgent.post(`/api/v1/projects/${project.id}/messages`).send({ content })).status).toBe(201);
    }
    const page1 = await memberAgent.get(`/api/v1/projects/${project.id}/messages?limit=2`);
    expect(page1.body.data.messages.map((m) => m.content)).toEqual(['two', 'three']);
    expect(page1.body.pagination.hasMore).toBe(true);

    const page2 = await memberAgent.get(
      `/api/v1/projects/${project.id}/messages?limit=2&before=${page1.body.pagination.nextBefore}`
    );
    expect(page2.body.data.messages.map((m) => m.content)).toEqual(['one']);
    expect(page2.body.pagination).toEqual({ limit: 2, hasMore: false, nextBefore: null });
  });

  test('rejects empty and oversized messages', async () => {
    expect((await memberAgent.post(`/api/v1/projects/${project.id}/messages`).send({ content: '  ' })).status).toBe(400);
    expect((await memberAgent.post(`/api/v1/projects/${project.id}/messages`).send({ content: 'x'.repeat(2001) })).status).toBe(400);
  });

  test('outsiders cannot read or post', async () => {
    const outsider = await loginAs(await createUser());
    expect((await outsider.get(`/api/v1/projects/${project.id}/messages`)).status).toBe(403);
    expect((await outsider.post(`/api/v1/projects/${project.id}/messages`).send({ content: 'hi' })).status).toBe(403);
  });

  test("deleting a user keeps their messages with an empty sender", async () => {
    await memberAgent.post(`/api/v1/projects/${project.id}/messages`).send({ content: 'from member' });
    const { agent: admin } = await userWithAgent({ role: 'ADMIN' });
    expect((await admin.delete(`/api/v1/admin/users/${member.id}`)).status).toBe(200);
    const res = await leaderAgent.get(`/api/v1/projects/${project.id}/messages`);
    expect(res.body.data.messages).toEqual([expect.objectContaining({ content: 'from member', sender: null })]);
  });
});
