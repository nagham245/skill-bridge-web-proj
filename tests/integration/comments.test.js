const { prisma, resetDb, userWithAgent, createProject, addMember } = require('../helpers');

let leader, leaderAgent, project, alice, aliceAgent, bob, bobAgent, task;
beforeEach(async () => {
  await resetDb();
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER', name: 'Lena Leader' }));
  project = await createProject(leaderAgent);
  ({ user: alice, agent: aliceAgent } = await userWithAgent({ name: 'Alice' }));
  ({ user: bob, agent: bobAgent } = await userWithAgent({ name: 'Bob' }));
  await addMember(project.id, alice.id);
  const res = await leaderAgent.post(`/api/v1/projects/${project.id}/tasks`).send({ title: 'Build login', assignedToId: alice.id });
  task = res.body.data.task;
});
afterAll(() => prisma.$disconnect());

const url = () => `/api/v1/projects/${project.id}/tasks/${task.id}/comments`;

test('members comment and read the discussion oldest first', async () => {
  await leaderAgent.post(url()).send({ body: 'First' });
  await aliceAgent.post(url()).send({ body: 'Second' });
  const res = await aliceAgent.get(url());
  expect(res.status).toBe(200);
  expect(res.body.data.comments.map((c) => c.body)).toEqual(['First', 'Second']);
  expect(res.body.data.comments[0].author).toMatchObject({ id: leader.id, name: 'Lena Leader' });
});

test('mentions notify project members only, and the assignee hears about comments', async () => {
  const res = await leaderAgent.post(url()).send({ body: '@Alice @Bob please check', mentions: [alice.id, bob.id, leader.id] });
  expect(res.status).toBe(201);
  expect(res.body.data.comment.mentions).toEqual([alice.id]); // bob is not a member, self is dropped
  const aliceNotes = await prisma.notification.findMany({ where: { userId: alice.id, type: { in: ['MENTION', 'TASK_COMMENT'] } } });
  expect(aliceNotes).toHaveLength(1); // mentioned, so no extra comment notification
  expect(aliceNotes[0]).toMatchObject({ type: 'MENTION', link: `/projects/${project.id}/tasks/${task.id}` });
  expect(await prisma.notification.count({ where: { userId: bob.id } })).toBe(0);

  await leaderAgent.post(url()).send({ body: 'Any update?' });
  expect(await prisma.notification.count({ where: { userId: alice.id, type: 'TASK_COMMENT' } })).toBe(1);
});

test('outsiders cannot read or write, and empty comments are rejected', async () => {
  expect((await bobAgent.get(url())).status).toBe(403);
  expect((await bobAgent.post(url()).send({ body: 'hi' })).status).toBe(403);
  expect((await aliceAgent.post(url()).send({ body: '   ' })).status).toBe(400);
  expect((await aliceAgent.post(`/api/v1/projects/${project.id}/tasks/999999/comments`).send({ body: 'x' })).status).toBe(404);
});

test('authors and the leader can delete comments, other members cannot', async () => {
  const c1 = (await leaderAgent.post(url()).send({ body: 'From leader' })).body.data.comment;
  const c2 = (await aliceAgent.post(url()).send({ body: 'From alice' })).body.data.comment;
  expect((await aliceAgent.delete(`${url()}/${c1.id}`)).status).toBe(403);
  expect((await aliceAgent.delete(`${url()}/${c2.id}`)).status).toBe(200);
  expect((await leaderAgent.delete(`${url()}/${c1.id}`)).status).toBe(200);
  expect(await prisma.taskComment.count()).toBe(0);
});

test('comments are removed with their task', async () => {
  await aliceAgent.post(url()).send({ body: 'note' });
  await leaderAgent.delete(`/api/v1/projects/${project.id}/tasks/${task.id}`);
  expect(await prisma.taskComment.count()).toBe(0);
});
