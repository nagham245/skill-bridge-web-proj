const { prisma, resetDb, createUser, loginAs, userWithAgent, createProject, addMember } = require('../helpers');
const { createNotification, notifyMany } = require('../../src/services/notification.service');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('notification endpoints', () => {
  test('lists newest first with unread count, filters unread, marks read', async () => {
    const { user, agent } = await userWithAgent();
    const n1 = await createNotification({ userId: user.id, type: 'INVITATION', message: 'first' });
    await createNotification({ userId: user.id, type: 'TASK_ASSIGNED', message: 'second', link: '/x' });

    const list = await agent.get('/api/v1/notifications');
    expect(list.body.data.unreadCount).toBe(2);
    expect(list.body.data.notifications.map((n) => n.message)).toEqual(['second', 'first']);
    expect(list.body.data.notifications[0]).toEqual(
      expect.objectContaining({ type: 'TASK_ASSIGNED', link: '/x', isRead: false, userId: user.id })
    );

    expect((await agent.patch(`/api/v1/notifications/${n1.id}/read`)).status).toBe(200);
    const unread = await agent.get('/api/v1/notifications?unread=true');
    expect(unread.body.data.notifications.map((n) => n.message)).toEqual(['second']);
    expect(unread.body.data.unreadCount).toBe(1);

    const all = await agent.patch('/api/v1/notifications/read-all');
    expect(all.body.data.updated).toBe(1);
    expect((await agent.get('/api/v1/notifications')).body.data.unreadCount).toBe(0);
  });

  test("cannot read another user's notification; bad ids are 400", async () => {
    const owner = await createUser();
    const n = await createNotification({ userId: owner.id, type: 'MESSAGE', message: 'private' });
    const { agent } = await userWithAgent();
    expect((await agent.patch(`/api/v1/notifications/${n.id}/read`)).status).toBe(404);
    expect((await agent.patch('/api/v1/notifications/abc/read')).status).toBe(400);
    expect((await agent.get('/api/v1/notifications')).body.data.notifications).toHaveLength(0);
  });
});

describe('notification service', () => {
  test('collapse keeps one unread notification per chat until it is read', async () => {
    const { agent: leaderAgent } = await userWithAgent({ role: 'LEADER' });
    const project = await createProject(leaderAgent, { title: 'Busy chat' });
    const member = await createUser();
    await addMember(project.id, member.id);

    for (const content of ['a', 'b', 'c']) {
      await leaderAgent.post(`/api/v1/projects/${project.id}/messages`).send({ content });
    }
    const unread = () => prisma.notification.findMany({ where: { userId: member.id, type: 'MESSAGE', isRead: false } });
    expect(await unread()).toHaveLength(1);
    expect((await unread())[0].message).toBe('New messages in "Busy chat"');

    await prisma.notification.updateMany({ where: { userId: member.id }, data: { isRead: true } });
    await leaderAgent.post(`/api/v1/projects/${project.id}/messages`).send({ content: 'd' });
    expect(await unread()).toHaveLength(1);
    expect(await prisma.notification.count({ where: { userId: member.id } })).toBe(2);
  });

  test('collapse is per link: different chats are separate', async () => {
    const user = await createUser();
    await notifyMany([user.id], { type: 'MESSAGE', message: 'm', link: '/projects/1/messages', collapse: true });
    await notifyMany([user.id], { type: 'MESSAGE', message: 'm', link: '/projects/2/messages', collapse: true });
    await notifyMany([user.id], { type: 'MESSAGE', message: 'm', link: '/projects/1/messages', collapse: true });
    expect(await prisma.notification.count({ where: { userId: user.id } })).toBe(2);
  });

  test('without collapse every call creates a notification, de-duplicating user ids', async () => {
    const a = await createUser();
    const b = await createUser();
    const created = await notifyMany([a.id, b.id, a.id], { type: 'MESSAGE', message: 'm' });
    expect(created).toHaveLength(2);
    expect(await notifyMany([], { type: 'MESSAGE', message: 'm' })).toEqual([]);
  });

  test('failures are logged and never thrown (best-effort)', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(await createNotification({ userId: 999999, type: 'INVITATION', message: 'x' })).toBeNull();
    expect(await notifyMany([999998, 999999], { type: 'MESSAGE', message: 'x' })).toEqual([]);
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  test('a failing notification does not fail the main action', async () => {
    const { agent: leaderAgent } = await userWithAgent({ role: 'LEADER' });
    const project = await createProject(leaderAgent);
    const member = await createUser();
    await addMember(project.id, member.id);

    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const create = jest.spyOn(prisma.notification, 'create').mockRejectedValue(new Error('db down'));
    const res = await leaderAgent
      .post(`/api/v1/projects/${project.id}/tasks`)
      .send({ title: 'Still created', assignedToId: member.id });
    create.mockRestore();
    spy.mockRestore();

    expect(res.status).toBe(201);
    expect(await prisma.task.count()).toBe(1);
    expect(await prisma.notification.count()).toBe(0);
  });
});
