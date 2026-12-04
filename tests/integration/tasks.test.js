const { prisma, resetDb, createUser, loginAs, userWithAgent, createProject, addMember } = require('../helpers');

let leader, leaderAgent, project, member, memberAgent;
beforeEach(async () => {
  await resetDb();
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  project = await createProject(leaderAgent, { title: 'Task project' });
  ({ user: member, agent: memberAgent } = await userWithAgent());
  await addMember(project.id, member.id);
});
afterAll(() => prisma.$disconnect());

const base = () => `/api/v1/projects/${project.id}/tasks`;

describe('task permissions', () => {
  test('the leader creates and assigns a task; the assignee is notified', async () => {
    const res = await leaderAgent
      .post(base())
      .send({ title: 'Build API', assignedToId: member.id, priority: 'HIGH', deadline: '2030-01-01T10:00:00Z' });
    expect(res.status).toBe(201);
    expect(res.body.data.task).toMatchObject({
      title: 'Build API',
      status: 'TODO',
      priority: 'HIGH',
      assignee: { id: member.id },
      createdBy: { id: leader.id },
    });
    expect(await prisma.notification.count({ where: { userId: member.id, type: 'TASK_ASSIGNED' } })).toBe(1);
  });

  test('members cannot create or delete tasks', async () => {
    expect((await memberAgent.post(base()).send({ title: 'Mine' })).status).toBe(403);
    const task = (await leaderAgent.post(base()).send({ title: 'Task' })).body.data.task;
    expect((await memberAgent.delete(`${base()}/${task.id}`)).status).toBe(403);
    expect((await leaderAgent.delete(`${base()}/${task.id}`)).status).toBe(200);
    expect((await leaderAgent.get(`${base()}/${task.id}`)).status).toBe(404);
  });

  test('tasks can only be assigned to project members', async () => {
    const outsider = await createUser();
    expect((await leaderAgent.post(base()).send({ title: 'X task', assignedToId: outsider.id })).status).toBe(400);
  });

  test('the assignee can change only the status of their own task; the leader is notified', async () => {
    const task = (await leaderAgent.post(base()).send({ title: 'Mine', assignedToId: member.id })).body.data.task;
    const other = (await leaderAgent.post(base()).send({ title: 'Not mine' })).body.data.task;

    expect((await memberAgent.patch(`${base()}/${task.id}`).send({ status: 'DONE' })).status).toBe(200);
    expect((await memberAgent.patch(`${base()}/${task.id}`).send({ title: 'Renamed' })).status).toBe(403);
    expect((await memberAgent.patch(`${base()}/${other.id}`).send({ status: 'DONE' })).status).toBe(403);
    expect(await prisma.notification.count({ where: { userId: leader.id, type: 'TASK_UPDATED' } })).toBe(1);
  });

  test('outsiders cannot see tasks', async () => {
    const outsider = await loginAs(await createUser());
    expect((await outsider.get(base())).status).toBe(403);
  });

  test('validates input and rejects empty updates', async () => {
    expect((await leaderAgent.post(base()).send({ title: 'X' })).status).toBe(400);
    expect((await leaderAgent.post(base()).send({ title: 'Valid', priority: 'URGENT' })).status).toBe(400);
    const task = (await leaderAgent.post(base()).send({ title: 'Valid' })).body.data.task;
    expect((await leaderAgent.patch(`${base()}/${task.id}`).send({})).status).toBe(400);
  });

  test('changing the deadline makes the task eligible for a new reminder', async () => {
    const task = (await leaderAgent.post(base()).send({ title: 'Remind me', deadline: '2030-01-01' })).body.data.task;
    await prisma.task.update({ where: { id: task.id }, data: { reminderSentAt: new Date() } });
    await leaderAgent.patch(`${base()}/${task.id}`).send({ priority: 'LOW' });
    expect((await prisma.task.findUnique({ where: { id: task.id } })).reminderSentAt).not.toBeNull();
    await leaderAgent.patch(`${base()}/${task.id}`).send({ deadline: '2030-02-01' });
    expect((await prisma.task.findUnique({ where: { id: task.id } })).reminderSentAt).toBeNull();
  });
});

describe('task lists', () => {
  test('filters by status, priority, assignee, search and overdue, with sorting and pagination', async () => {
    const past = new Date(Date.now() - 86400000).toISOString();
    await leaderAgent.post(base()).send({ title: 'Overdue one', assignedToId: member.id, deadline: past, priority: 'HIGH' });
    await leaderAgent.post(base()).send({ title: 'Later one', assignedToId: member.id, deadline: '2030-01-01', priority: 'LOW' });
    await leaderAgent.post(base()).send({ title: 'Unassigned', status: 'DONE', deadline: past });

    const mine = await memberAgent.get(`${base()}?assignee=me&sort=deadline`);
    expect(mine.body.data.tasks.map((t) => t.title)).toEqual(['Overdue one', 'Later one']);
    expect((await memberAgent.get(`${base()}?overdue=true`)).body.data.tasks.map((t) => t.title)).toEqual(['Overdue one']);
    expect((await memberAgent.get(`${base()}?priority=LOW`)).body.data.tasks).toHaveLength(1);
    expect((await memberAgent.get(`${base()}?status=DONE`)).body.data.tasks).toHaveLength(1);
    expect((await memberAgent.get(`${base()}?search=later`)).body.data.tasks).toHaveLength(1);
    const page = await memberAgent.get(`${base()}?limit=2&page=2`);
    expect(page.body.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });
});

describe('GET /users/me/tasks (across projects)', () => {
  test('returns only my tasks from every project, with project info, filters and pagination', async () => {
    const { agent: leader2 } = await userWithAgent({ role: 'LEADER' });
    const project2 = await createProject(leader2, { title: 'Second project' });
    await addMember(project2.id, member.id);

    await leaderAgent.post(base()).send({ title: 'Task A', assignedToId: member.id, deadline: '2030-01-02', priority: 'HIGH' });
    await leaderAgent.post(base()).send({ title: 'Not mine' });
    await leader2.post(`/api/v1/projects/${project2.id}/tasks`).send({ title: 'Task B', assignedToId: member.id, deadline: '2030-01-01' });
    await leader2
      .post(`/api/v1/projects/${project2.id}/tasks`)
      .send({ title: 'Task C', assignedToId: member.id, status: 'DONE' });

    const all = await memberAgent.get('/api/v1/users/me/tasks');
    expect(all.status).toBe(200);
    expect(all.body.data.tasks.map((t) => t.title)).toEqual(['Task B', 'Task A', 'Task C']); // default sort: nearest deadline first
    expect(all.body.data.tasks[0].project).toEqual({ id: project2.id, title: 'Second project', status: 'OPEN' });

    expect((await memberAgent.get(`/api/v1/users/me/tasks?projectId=${project.id}`)).body.data.tasks.map((t) => t.title)).toEqual(['Task A']);
    expect((await memberAgent.get('/api/v1/users/me/tasks?status=DONE')).body.data.tasks.map((t) => t.title)).toEqual(['Task C']);
    expect((await memberAgent.get('/api/v1/users/me/tasks?priority=HIGH')).body.data.tasks).toHaveLength(1);
    const page = await memberAgent.get('/api/v1/users/me/tasks?limit=1&page=3');
    expect(page.body.pagination).toEqual({ page: 3, limit: 1, total: 3, totalPages: 3 });

    expect((await memberAgent.get('/api/v1/users/me/tasks?status=LATE')).status).toBe(400);
    const { request, app } = require('../helpers');
    expect((await request(app).get('/api/v1/users/me/tasks')).status).toBe(401);
  });
});
