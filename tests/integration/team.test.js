const { prisma, resetDb, createUser, loginAs, userWithAgent, createProject, addMember } = require('../helpers');

let leader, leaderAgent, project, member, memberAgent, other, otherAgent;
beforeEach(async () => {
  await resetDb();
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  project = await createProject(leaderAgent);
  ({ user: member, agent: memberAgent } = await userWithAgent());
  ({ user: other, agent: otherAgent } = await userWithAgent());
  await addMember(project.id, member.id);
  await addMember(project.id, other.id);
});
afterAll(() => prisma.$disconnect());

const roles = async () => {
  const p = await prisma.project.findUnique({ where: { id: project.id }, select: { leaderId: true } });
  const rows = await prisma.projectMember.findMany({ where: { projectId: project.id } });
  return { leaderId: p.leaderId, byUser: Object.fromEntries(rows.map((r) => [r.userId, r.projectRole])) };
};

describe('members', () => {
  test('members see the team; outsiders of a public project get 403', async () => {
    const res = await memberAgent.get(`/api/v1/projects/${project.id}/members`);
    expect(res.status).toBe(200);
    expect(res.body.data.members[0]).toMatchObject({ projectRole: 'LEADER', user: { id: leader.id } });
    const outsider = await loginAs(await createUser());
    expect((await outsider.get(`/api/v1/projects/${project.id}/members`)).status).toBe(403);
  });

  test('the leader removes a member: tasks are unassigned and the member is notified', async () => {
    const task = await prisma.task.create({ data: { projectId: project.id, title: 'T', assignedToId: member.id } });
    const res = await leaderAgent.delete(`/api/v1/projects/${project.id}/members/${member.id}`);
    expect(res.status).toBe(200);
    expect((await prisma.task.findUnique({ where: { id: task.id } })).assignedToId).toBeNull();
    expect(await prisma.notification.findFirst({ where: { userId: member.id, type: 'MEMBER_REMOVED' } })).not.toBeNull();
  });

  test('a member can leave but cannot remove others; the leader cannot be removed', async () => {
    expect((await memberAgent.delete(`/api/v1/projects/${project.id}/members/${other.id}`)).status).toBe(403);
    expect((await leaderAgent.delete(`/api/v1/projects/${project.id}/members/${leader.id}`)).status).toBe(400);
    expect((await memberAgent.delete(`/api/v1/projects/${project.id}/members/${member.id}`)).body.message).toBe(
      'You left the project'
    );
  });
});

describe('leadership transfer and role changes', () => {
  test('transfer keeps leaderId and projectRole consistent and moves permissions', async () => {
    const res = await leaderAgent.post(`/api/v1/projects/${project.id}/transfer-leadership`).send({ userId: member.id });
    expect(res.status).toBe(200);
    expect(await roles()).toEqual({
      leaderId: member.id,
      byUser: { [leader.id]: 'MEMBER', [member.id]: 'LEADER', [other.id]: 'MEMBER' },
    });
    expect(res.body.data.members[0]).toMatchObject({ projectRole: 'LEADER', user: { id: member.id } });

    // new leader can manage; the old leader cannot
    expect((await memberAgent.patch(`/api/v1/projects/${project.id}`).send({ title: 'Renamed project' })).status).toBe(200);
    expect((await leaderAgent.patch(`/api/v1/projects/${project.id}`).send({ title: 'Nope nope' })).status).toBe(403);
    expect((await leaderAgent.post(`/api/v1/projects/${project.id}/transfer-leadership`).send({ userId: leader.id })).status).toBe(403);

    const note = await prisma.notification.findFirst({ where: { userId: member.id, type: 'ROLE_CHANGED' } });
    expect(note.message).toMatch(/You are now the leader/);
  });

  test('PATCH members/:userId/role with LEADER transfers leadership', async () => {
    const res = await leaderAgent.patch(`/api/v1/projects/${project.id}/members/${other.id}/role`).send({ projectRole: 'LEADER' });
    expect(res.status).toBe(200);
    expect((await roles()).leaderId).toBe(other.id);
  });

  test('the leader cannot step down to MEMBER without transferring; MEMBER to MEMBER is a no-op', async () => {
    const down = await leaderAgent.patch(`/api/v1/projects/${project.id}/members/${leader.id}/role`).send({ projectRole: 'MEMBER' });
    expect(down.status).toBe(400);
    const same = await leaderAgent.patch(`/api/v1/projects/${project.id}/members/${member.id}/role`).send({ projectRole: 'MEMBER' });
    expect(same.status).toBe(200);
    expect(same.body.message).toBe('Role unchanged');
    expect((await roles()).leaderId).toBe(leader.id);
  });

  test('rejects invalid targets and non-leaders', async () => {
    const outsider = await createUser();
    const url = `/api/v1/projects/${project.id}/transfer-leadership`;
    expect((await leaderAgent.post(url).send({ userId: outsider.id })).status).toBe(404);
    expect((await leaderAgent.post(url).send({ userId: leader.id })).status).toBe(400);
    expect((await leaderAgent.post(url).send({ userId: 'x' })).status).toBe(400);
    expect((await memberAgent.post(url).send({ userId: other.id })).status).toBe(403);
    expect((await leaderAgent.patch(`/api/v1/projects/${project.id}/members/${member.id}/role`).send({ projectRole: 'OWNER' })).status).toBe(400);
    expect((await roles()).leaderId).toBe(leader.id);
  });

  test('an admin can transfer leadership, and both leaders are notified', async () => {
    const { agent: admin } = await userWithAgent({ role: 'ADMIN' });
    const res = await admin.post(`/api/v1/projects/${project.id}/transfer-leadership`).send({ userId: other.id });
    expect(res.status).toBe(200);
    expect((await roles()).leaderId).toBe(other.id);
    const types = await prisma.notification.findMany({ where: { type: 'ROLE_CHANGED' }, select: { userId: true } });
    expect(types.map((t) => t.userId).sort()).toEqual([leader.id, other.id].sort());
  });
});
