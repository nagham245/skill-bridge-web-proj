const http = require('http');
const jwt = require('jsonwebtoken');
const { io: connectClient } = require('socket.io-client');
const { app, prisma, resetDb, userWithAgent, createProject, addMember, createUser } = require('../helpers');
const { initSocket } = require('../../src/config/socket');

let server, io, baseUrl;
const clients = [];

beforeAll(async () => {
  server = http.createServer(app);
  io = initSocket(server);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});
afterEach(() => clients.splice(0).forEach((c) => c.close()));
afterAll(async () => {
  io.close();
  await prisma.$disconnect();
});
beforeEach(resetDb);

const connect = (headers = {}) =>
  new Promise((resolve) => {
    const socket = connectClient(baseUrl, {
      transports: ['websocket'],
      extraHeaders: headers,
      reconnection: false,
      forceNew: true,
    });
    clients.push(socket);
    socket.on('connect', () => resolve({ socket, ok: true }));
    socket.on('connect_error', (err) => resolve({ socket, ok: false, error: err.message }));
  });

const nextEvent = (socket, event, ms = 2000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event} within ${ms}ms`)), ms);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

const emitAck = (socket, event, payload) => new Promise((resolve) => socket.emit(event, payload, resolve));

describe('Socket.IO authentication', () => {
  test('accepts the login cookie, even among other cookies', async () => {
    const { agent } = await userWithAgent();
    expect((await connect({ cookie: agent.cookie })).ok).toBe(true);
    expect((await connect({ cookie: `theme=dark; ${agent.cookie}; x=1` })).ok).toBe(true);
  });

  test('rejects missing, invalid, forged, expired and orphaned tokens', async () => {
    const user = await createUser();
    const cookies = [
      undefined,
      'token=garbage',
      `token=${jwt.sign({ id: user.id }, 'wrong-secret')}`,
      `token=${jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: -10 })}`,
      `token=${jwt.sign({ id: 999999 }, process.env.JWT_SECRET)}`,
    ];
    for (const cookie of cookies) {
      const result = await connect(cookie ? { cookie } : {});
      expect(result).toMatchObject({ ok: false, error: 'Not authenticated' });
    }
  });

  test('rejects a connection from a foreign website even with a valid cookie', async () => {
    const { agent } = await userWithAgent();
    const foreign = await connect({ cookie: agent.cookie, origin: 'https://evil.example' });
    expect(foreign.ok).toBe(false);
    const allowed = await connect({ cookie: agent.cookie, origin: 'http://localhost:3000' });
    expect(allowed.ok).toBe(true);
  });
});

describe('Socket.IO events', () => {
  let leader, leaderAgent, project, member, memberAgent;
  beforeEach(async () => {
    ({ user: leader, agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
    project = await createProject(leaderAgent, { title: 'Live project' });
    ({ user: member, agent: memberAgent } = await userWithAgent());
    await addMember(project.id, member.id);
  });

  test('members join the project room; outsiders cannot', async () => {
    const { socket } = await connect({ cookie: memberAgent.cookie });
    expect(await emitAck(socket, 'project:join', project.id)).toEqual({ ok: true });

    const { agent: outsiderAgent } = await userWithAgent();
    const { socket: outsider } = await connect({ cookie: outsiderAgent.cookie });
    expect(await emitAck(outsider, 'project:join', project.id)).toEqual({
      ok: false,
      message: 'You are not a member of this project',
    });
    expect((await emitAck(outsider, 'project:join', 'abc')).ok).toBe(false);
  });

  test('message:send saves, broadcasts message:new and notifies other members', async () => {
    const { socket: leaderSocket } = await connect({ cookie: leaderAgent.cookie });
    const { socket: memberSocket } = await connect({ cookie: memberAgent.cookie });
    await emitAck(leaderSocket, 'project:join', project.id);

    const broadcast = nextEvent(leaderSocket, 'message:new');
    const notified = nextEvent(memberSocket, 'notification:new');
    expect(await emitAck(leaderSocket, 'message:send', { projectId: project.id, content: 'Hello team' })).toEqual({ ok: true });

    expect(await broadcast).toMatchObject({ content: 'Hello team', sender: { id: leader.id } });
    expect(await notified).toMatchObject({ type: 'MESSAGE', userId: member.id, isRead: false });
    expect(await prisma.message.count()).toBe(1);

    expect(await emitAck(leaderSocket, 'message:send', { projectId: project.id, content: '' })).toEqual({
      ok: false,
      message: 'Invalid input',
    });
  });

  test('REST actions push task, invitation and leadership events live', async () => {
    const { socket: memberSocket } = await connect({ cookie: memberAgent.cookie });
    await emitAck(memberSocket, 'project:join', project.id);

    const created = nextEvent(memberSocket, 'task:created');
    const assigned = nextEvent(memberSocket, 'notification:new');
    await leaderAgent.post(`/api/v1/projects/${project.id}/tasks`).send({ title: 'Live task', assignedToId: member.id });
    expect(await created).toMatchObject({ title: 'Live task' });
    expect(await assigned).toMatchObject({ type: 'TASK_ASSIGNED' });

    const changed = nextEvent(memberSocket, 'project:leader-changed');
    await leaderAgent.post(`/api/v1/projects/${project.id}/transfer-leadership`).send({ userId: member.id });
    expect(await changed).toEqual({ projectId: project.id, previousLeaderId: leader.id, leaderId: member.id });
  });

  test('a removed member is taken out of the project room', async () => {
    const { socket: memberSocket } = await connect({ cookie: memberAgent.cookie });
    await emitAck(memberSocket, 'project:join', project.id);
    const removed = nextEvent(memberSocket, 'notification:new');
    await leaderAgent.delete(`/api/v1/projects/${project.id}/members/${member.id}`);
    expect(await removed).toMatchObject({ type: 'MEMBER_REMOVED' });

    let received = false;
    memberSocket.on('message:new', () => {
      received = true;
    });
    await leaderAgent.post(`/api/v1/projects/${project.id}/messages`).send({ content: 'after removal' });
    await new Promise((r) => setTimeout(r, 300));
    expect(received).toBe(false);
  });
});

describe('Socket.IO access changes', () => {
  test('an admin changing a user role or deleting the user closes their live connection', async () => {
    const { agent: adminAgent } = await userWithAgent({ role: 'ADMIN' });
    const { user, agent } = await userWithAgent();
    const { socket } = await connect({ cookie: agent.cookie });

    const closed = nextEvent(socket, 'disconnect');
    const res = await adminAgent.patch(`/api/v1/admin/users/${user.id}/role`).send({ role: 'LEADER' });
    expect(res.status).toBe(200);
    expect(await closed).toBe('io server disconnect');

    const second = (await connect({ cookie: agent.cookie })).socket;
    const closedAgain = nextEvent(second, 'disconnect');
    expect((await adminAgent.delete(`/api/v1/admin/users/${user.id}`)).status).toBe(200);
    expect(await closedAgain).toBe('io server disconnect');
  });
});
