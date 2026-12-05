const { prisma, resetDb, userWithAgent, createProject, createSkills, addMember } = require('../helpers');

let leader, leaderAgent, member, memberAgent, react, node, figma;
beforeEach(async () => {
  await resetDb();
  [react, node, figma] = await createSkills(['React', 'Node.js', 'Figma']);
  ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  ({ user: member, agent: memberAgent } = await userWithAgent());
});
afterAll(() => prisma.$disconnect());

const skills = (...list) => list.map((s) => ({ skillId: s.id, requiredLevel: 'BEGINNER' }));

test('members without skills are asked to add some', async () => {
  const res = await memberAgent.get('/api/v1/users/me/recommendations');
  expect(res.status).toBe(200);
  expect(res.body.data).toMatchObject({ needsSkills: true, projects: [] });
});

test('recommends matching public active projects, best match first', async () => {
  await prisma.userSkill.createMany({ data: [{ userId: member.id, skillId: react.id }, { userId: member.id, skillId: node.id }] });
  const full = await createProject(leaderAgent, { title: 'Full match', skills: skills(react, node) });
  const half = await createProject(leaderAgent, { title: 'Half match', skills: skills(react, figma) });
  await createProject(leaderAgent, { title: 'No match', skills: skills(figma) });
  await createProject(leaderAgent, { title: 'Private', visibility: 'PRIVATE', skills: skills(react) });
  const done = await createProject(leaderAgent, { title: 'Done', skills: skills(react) });
  await leaderAgent.patch(`/api/v1/projects/${done.id}`).send({ status: 'COMPLETED' });
  const joined = await createProject(leaderAgent, { title: 'Joined', skills: skills(react) });
  await addMember(joined.id, member.id);
  await memberAgent.post(`/api/v1/projects/${half.id}/join-requests`).send({});

  const res = await memberAgent.get('/api/v1/users/me/recommendations');
  const list = res.body.data.projects;
  expect(list.map((p) => p.title)).toEqual(['Full match', 'Half match']);
  expect(list[0].match.score).toBe(100);
  expect(list[0].id).toBe(full.id);
  expect(list[1].joinRequestStatus).toBe('PENDING');
});

test('leaders see missing skills and people who cover them', async () => {
  const project = await createProject(leaderAgent, { title: 'Needs design', skills: skills(react, figma) });
  await prisma.userSkill.create({ data: { userId: leader.id, skillId: react.id } });
  await prisma.userSkill.create({ data: { userId: member.id, skillId: figma.id } });

  const res = await leaderAgent.get('/api/v1/users/me/recommendations');
  const entry = res.body.data.leader.find((l) => l.project.id === project.id);
  expect(entry.missingSkills.map((s) => s.name)).toEqual(['Figma']);
  expect(entry.people[0]).toMatchObject({ id: member.id, covers: ['Figma'] });
});
