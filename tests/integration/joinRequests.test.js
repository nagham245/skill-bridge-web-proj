const { prisma, resetDb, createUser, userWithAgent, createProject } = require('../helpers');

let leader, leaderAgent, project, member, memberAgent;
beforeEach(async () => {
  await resetDb();
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  project = await createProject(leaderAgent, { title: 'Open project' });
  ({ user: member, agent: memberAgent } = await userWithAgent());
});
afterAll(() => prisma.$disconnect());

const ask = (agent = memberAgent, body = {}) => agent.post(`/api/v1/projects/${project.id}/join-requests`).send(body);

describe('asking to join', () => {
  test('a member asks to join a public project and the leader is notified', async () => {
    const res = await ask(memberAgent, { message: 'I can help with the API' });
    expect(res.status).toBe(201);
    expect(res.body.data.request).toMatchObject({ status: 'PENDING', message: 'I can help with the API' });
    const note = await prisma.notification.findFirst({ where: { userId: leader.id } });
    expect(note).toMatchObject({ type: 'JOIN_REQUEST', link: `/projects/${project.id}/team` });

    const detail = await memberAgent.get(`/api/v1/projects/${project.id}`);
    expect(detail.body.data.project.viewer.joinRequest).toMatchObject({ status: 'PENDING' });
  });

  test('prevents duplicate requests and requests from existing members', async () => {
    await ask();
    expect((await ask()).status).toBe(409);
    expect((await ask(leaderAgent)).status).toBe(409);
    expect(await prisma.joinRequest.count()).toBe(1);
  });

  test('private, closed and unknown projects cannot be joined; admins cannot ask', async () => {
    await leaderAgent.patch(`/api/v1/projects/${project.id}`).send({ visibility: 'PRIVATE' });
    expect((await ask()).status).toBe(404);
    await leaderAgent.patch(`/api/v1/projects/${project.id}`).send({ visibility: 'PUBLIC', status: 'COMPLETED' });
    expect((await ask()).status).toBe(400);
    expect((await memberAgent.post('/api/v1/projects/999999/join-requests').send({})).status).toBe(404);
    await leaderAgent.patch(`/api/v1/projects/${project.id}`).send({ status: 'OPEN' });
    const { agent: adminAgent } = await userWithAgent({ role: 'ADMIN' });
    expect((await ask(adminAgent)).status).toBe(400);
  });

  test('a pending invitation must be accepted instead', async () => {
    await leaderAgent.post(`/api/v1/projects/${project.id}/invitations`).send({ receiverId: member.id });
    expect((await ask()).status).toBe(409);
  });
});

describe('answering requests', () => {
  test('the leader sees requests with the applicant match and accepts one', async () => {
    const { body } = await ask();
    const list = await leaderAgent.get(`/api/v1/projects/${project.id}/join-requests?status=PENDING`);
    expect(list.status).toBe(200);
    expect(list.body.data.requests).toHaveLength(1);
    expect(list.body.data.requests[0].match).toBeDefined();

    const res = await leaderAgent.post(`/api/v1/projects/${project.id}/join-requests/${body.data.request.id}/accept`);
    expect(res.status).toBe(200);
    expect(res.body.data.request.status).toBe('ACCEPTED');
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: project.id, userId: member.id } },
    });
    expect(membership.projectRole).toBe('MEMBER');
    const note = await prisma.notification.findFirst({ where: { userId: member.id, type: 'JOIN_REQUEST_RESPONSE' } });
    expect(note.link).toBe(`/projects/${project.id}`);

    // answering twice fails
    const again = await leaderAgent.post(`/api/v1/projects/${project.id}/join-requests/${body.data.request.id}/reject`);
    expect(again.status).toBe(409);
  });

  test('a rejected request does not add the member, and they can ask again', async () => {
    const { body } = await ask();
    const res = await leaderAgent.post(`/api/v1/projects/${project.id}/join-requests/${body.data.request.id}/reject`);
    expect(res.body.data.request.status).toBe('REJECTED');
    expect(await prisma.projectMember.count({ where: { projectId: project.id, userId: member.id } })).toBe(0);
    const again = await ask();
    expect(again.status).toBe(201);
    expect(again.body.data.request.id).toBe(body.data.request.id);
  });

  test('only the leader can list or answer requests', async () => {
    const { body } = await ask();
    const { agent: otherAgent } = await userWithAgent();
    expect((await otherAgent.get(`/api/v1/projects/${project.id}/join-requests`)).status).toBe(403);
    expect((await memberAgent.post(`/api/v1/projects/${project.id}/join-requests/${body.data.request.id}/accept`)).status).toBe(403);
  });

  test('members see and withdraw their own requests', async () => {
    const { body } = await ask();
    const mine = await memberAgent.get('/api/v1/join-requests');
    expect(mine.body.data.requests[0]).toMatchObject({ status: 'PENDING', project: { id: project.id } });

    const other = await createUser();
    expect(other).toBeTruthy();
    const { agent: otherAgent } = await userWithAgent();
    expect((await otherAgent.delete(`/api/v1/join-requests/${body.data.request.id}`)).status).toBe(404);

    const res = await memberAgent.delete(`/api/v1/join-requests/${body.data.request.id}`);
    expect(res.body.data.request.status).toBe('CANCELLED');
    expect((await memberAgent.delete(`/api/v1/join-requests/${body.data.request.id}`)).status).toBe(409);
  });

  test('accepting an invitation settles a pending join request', async () => {
    await ask();
    const inv = await leaderAgent.post(`/api/v1/projects/${project.id}/invitations`).send({ receiverId: member.id });
    expect(inv.status).toBe(201);
    await memberAgent.post(`/api/v1/invitations/${inv.body.data.invitation.id}/accept`);
    const jr = await prisma.joinRequest.findFirst({ where: { userId: member.id } });
    expect(jr.status).toBe('ACCEPTED');
  });
});
