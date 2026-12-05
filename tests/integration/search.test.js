const { prisma, resetDb, userWithAgent, createProject, createSkills, addMember } = require('../helpers');

let leaderAgent, member, memberAgent, outsiderAgent, pub, priv;
beforeEach(async () => {
  await resetDb();
  let leader;
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER', name: 'Rana Leader' }));
  ({ user: member, agent: memberAgent } = await userWithAgent({ name: 'Omar Member' }));
  ({ agent: outsiderAgent } = await userWithAgent({ name: 'Sami Outsider' }));
  pub = await createProject(leaderAgent, { title: 'Campus Rideshare App' });
  priv = await createProject(leaderAgent, { title: 'Campus Secret Lab', visibility: 'PRIVATE' });
  await addMember(priv.id, member.id);
  await leaderAgent.post(`/api/v1/projects/${priv.id}/tasks`).send({ title: 'Campus map research' });
  expect(leader).toBeTruthy();
});
afterAll(() => prisma.$disconnect());

test('finds projects, people and tasks the user can see', async () => {
  const res = await memberAgent.get('/api/v1/search?q=campus');
  expect(res.status).toBe(200);
  expect(res.body.data.projects.map((p) => p.title).sort()).toEqual(['Campus Rideshare App', 'Campus Secret Lab']);
  expect(res.body.data.tasks).toHaveLength(1);
  expect(res.body.data.tasks[0].project.id).toBe(priv.id);
});

test('outsiders do not see private projects or their tasks', async () => {
  const res = await outsiderAgent.get('/api/v1/search?q=campus');
  expect(res.body.data.projects.map((p) => p.id)).toEqual([pub.id]);
  expect(res.body.data.tasks).toHaveLength(0);
});

test('finds people by name or skill and never shows admins or emails', async () => {
  const [react] = await createSkills(['React']);
  await prisma.userSkill.create({ data: { userId: member.id, skillId: react.id } });
  await userWithAgent({ role: 'ADMIN', name: 'Omar Admin' });
  const byName = await outsiderAgent.get('/api/v1/search?q=omar');
  expect(byName.body.data.users.map((u) => u.name)).toEqual(['Omar Member']);
  expect(byName.body.data.users[0].email).toBeUndefined();
  const bySkill = await outsiderAgent.get('/api/v1/search?q=react');
  expect(bySkill.body.data.users[0]).toMatchObject({ id: member.id, skills: ['React'] });
});

test('requires a query and a session', async () => {
  expect((await memberAgent.get('/api/v1/search?q=')).status).toBe(400);
  const request = require('supertest');
  expect((await request(require('../../src/app')).get('/api/v1/search?q=x')).status).toBe(401);
});
