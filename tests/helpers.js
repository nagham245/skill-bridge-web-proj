const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

const PASSWORD = 'Password123';
const passwordHash = bcrypt.hashSync(PASSWORD, 4); // low cost keeps the suite fast

// Empties every table and resets ids. Only ever used on the test database.
async function resetDb() {
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

let counter = 0;
async function createUser({ role = 'MEMBER', name, ...rest } = {}) {
  counter += 1;
  return prisma.user.create({
    data: {
      name: name ?? `${role.toLowerCase()} ${counter}`,
      email: `user${counter}-${Date.now()}@test.dev`,
      passwordHash,
      role,
      ...rest,
    },
  });
}

// A supertest agent that keeps the login cookie, like a browser
async function loginAs(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed for ${user.email}: ${res.status}`);
  agent.cookie = res.headers['set-cookie'][0].split(';')[0];
  return agent;
}

// user + logged-in agent in one call
async function userWithAgent(opts) {
  const user = await createUser(opts);
  return { user, agent: await loginAs(user) };
}

async function createSkills(names) {
  const skills = [];
  for (const name of names) skills.push(await prisma.skill.create({ data: { name } }));
  return skills;
}

async function createProject(agent, body = {}) {
  const res = await agent.post('/api/v1/projects').send({
    title: 'Test project',
    description: 'A project used by the automated tests',
    ...body,
  });
  if (res.status !== 201) throw new Error(`createProject failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.project;
}

// direct membership, skipping the invitation flow
const addMember = (projectId, userId) =>
  prisma.projectMember.create({ data: { projectId, userId, projectRole: 'MEMBER' } });

module.exports = {
  app,
  prisma,
  request,
  PASSWORD,
  resetDb,
  createUser,
  loginAs,
  userWithAgent,
  createSkills,
  createProject,
  addMember,
};
