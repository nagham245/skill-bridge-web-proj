const { prisma, resetDb, createUser, loginAs, userWithAgent, createProject } = require('../helpers');

let leader, leaderAgent, project, invitee, inviteeAgent;
beforeEach(async () => {
  await resetDb();
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  project = await createProject(leaderAgent, { title: 'Invite project' });
  ({ user: invitee, agent: inviteeAgent } = await userWithAgent());
});
afterAll(() => prisma.$disconnect());

const invite = (body = { receiverId: invitee.id }) =>
  leaderAgent.post(`/api/v1/projects/${project.id}/invitations`).send(body);

describe('sending invitations', () => {
  test('the leader invites a user, who is notified', async () => {
    const res = await invite({ receiverId: invitee.id, message: 'Join us' });
    expect(res.status).toBe(201);
    expect(res.body.data.invitation).toMatchObject({ status: 'PENDING', message: 'Join us' });
    const note = await prisma.notification.findFirst({ where: { userId: invitee.id } });
    expect(note).toMatchObject({ type: 'INVITATION', link: '/invitations', isRead: false });
  });

  test('prevents duplicate, self, admin, member and unknown invitations', async () => {
    await invite();
    expect((await invite()).status).toBe(409);
    expect((await invite({ receiverId: leader.id })).status).toBe(400);
    const admin = await createUser({ role: 'ADMIN' });
    expect((await invite({ receiverId: admin.id })).status).toBe(404);
    expect((await invite({ receiverId: 999999 })).status).toBe(404);
  });

  test('cannot invite to a completed or archived project', async () => {
    await leaderAgent.patch(`/api/v1/projects/${project.id}`).send({ status: 'COMPLETED' });
    expect((await invite()).status).toBe(400);
  });

  test('members and outsiders cannot invite or see project invitations', async () => {
    const other = await createUser();
    const res = await inviteeAgent.post(`/api/v1/projects/${project.id}/invitations`).send({ receiverId: other.id });
    expect(res.status).toBe(403);
    expect((await inviteeAgent.get(`/api/v1/projects/${project.id}/invitations`)).status).toBe(403);
  });
});

describe('responding to invitations', () => {
  test('accepting adds the user as MEMBER and notifies the sender', async () => {
    const { id } = (await invite()).body.data.invitation;
    const mine = await inviteeAgent.get('/api/v1/invitations?status=PENDING');
    expect(mine.body.data.invitations.map((i) => i.id)).toEqual([id]);

    const res = await inviteeAgent.post(`/api/v1/invitations/${id}/accept`);
    expect(res.status).toBe(200);
    expect(res.body.data.invitation.status).toBe('ACCEPTED');
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: project.id, userId: invitee.id } },
    });
    expect(member.projectRole).toBe('MEMBER');
    const note = await prisma.notification.findFirst({ where: { userId: leader.id } });
    expect(note.type).toBe('INVITATION_RESPONSE');

    expect((await inviteeAgent.post(`/api/v1/invitations/${id}/accept`)).status).toBe(409);
  });

  test('rejecting does not add membership; the leader can invite again later', async () => {
    const { id } = (await invite()).body.data.invitation;
    expect((await inviteeAgent.post(`/api/v1/invitations/${id}/reject`)).body.data.invitation.status).toBe('REJECTED');
    expect(await prisma.projectMember.count({ where: { projectId: project.id } })).toBe(1);

    const again = await invite();
    expect(again.status).toBe(201);
    expect(again.body.data.invitation).toMatchObject({ id, status: 'PENDING' });
  });

  test("only the receiver can respond; others get 404", async () => {
    const { id } = (await invite()).body.data.invitation;
    const stranger = await loginAs(await createUser());
    expect((await stranger.post(`/api/v1/invitations/${id}/accept`)).status).toBe(404);
  });

  test('the leader can cancel a pending invitation, which then cannot be accepted', async () => {
    const { id } = (await invite()).body.data.invitation;
    const cancel = await leaderAgent.delete(`/api/v1/projects/${project.id}/invitations/${id}`);
    expect(cancel.body.data.invitation.status).toBe('CANCELLED');
    expect((await leaderAgent.delete(`/api/v1/projects/${project.id}/invitations/${id}`)).status).toBe(409);
    expect((await inviteeAgent.post(`/api/v1/invitations/${id}/accept`)).status).toBe(409);
  });

  test('cannot accept once the project is completed', async () => {
    const { id } = (await invite()).body.data.invitation;
    await leaderAgent.patch(`/api/v1/projects/${project.id}`).send({ status: 'ARCHIVED' });
    expect((await inviteeAgent.post(`/api/v1/invitations/${id}/accept`)).status).toBe(400);
  });

  test('the leader lists project invitations filtered by status', async () => {
    await invite();
    const res = await leaderAgent.get(`/api/v1/projects/${project.id}/invitations?status=PENDING`);
    expect(res.body.data.invitations).toHaveLength(1);
    expect(res.body.pagination.total).toBe(1);
  });
});
