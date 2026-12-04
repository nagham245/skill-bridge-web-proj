const jwt = require('jsonwebtoken');
const { app, prisma, request, resetDb, createUser, loginAs, PASSWORD } = require('../helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('POST /api/v1/auth/register', () => {
  test('creates a MEMBER by default, hashes the password and sets an HTTP-only cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'New User', email: 'NEW@Example.com', password: 'Password123' });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ name: 'New User', email: 'new@example.com', role: 'MEMBER' });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/^token=.+HttpOnly/);

    const stored = await prisma.user.findUnique({ where: { email: 'new@example.com' } });
    expect(stored.passwordHash).not.toBe('Password123');
  });

  test('allows choosing LEADER but never ADMIN', async () => {
    const leader = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Lead', email: 'lead@example.com', password: 'Password123', role: 'LEADER' });
    expect(leader.body.data.user.role).toBe('LEADER');

    const admin = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Bad', email: 'bad@example.com', password: 'Password123', role: 'ADMIN' });
    expect(admin.status).toBe(400);
    expect(admin.body.errors[0].field).toBe('role');
  });

  test('returns field errors for invalid input', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ name: 'A', email: 'nope', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'name', 'password']);
  });

  test('rejects a duplicate email with 409', async () => {
    const user = await createUser();
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Dup', email: user.email, password: 'Password123' });
    expect(res.status).toBe(409);
  });
});

describe('login, session and logout', () => {
  test('logs in with valid credentials and returns the user without secrets', async () => {
    const user = await createUser({ role: 'LEADER' });
    const res = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({ id: user.id, name: user.name, email: user.email, role: 'LEADER' });
  });

  test('rejects a wrong password and an unknown email with the same message', async () => {
    const user = await createUser();
    const wrong = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: 'nope' });
    const unknown = await request(app).post('/api/v1/auth/login').send({ email: 'x@y.com', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  test('cookie lifetime matches the token expiry', async () => {
    const user = await createUser();
    const res = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD });
    const cookie = res.headers['set-cookie'][0];
    const token = cookie.split(';')[0].split('=')[1];
    const { exp } = jwt.decode(token);
    const expires = new Date(cookie.match(/Expires=([^;]+)/)[1]).getTime();
    expect(Math.abs(expires - exp * 1000)).toBeLessThan(5000);
  });

  test('GET /auth/me requires a session', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    const user = await createUser();
    const agent = await loginAs(user);
    const res = await agent.get('/api/v1/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(user.email);
  });

  test('rejects forged, expired and orphaned tokens', async () => {
    const user = await createUser();
    const forged = jwt.sign({ id: user.id }, 'not-the-secret');
    const expired = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: -10 });
    const orphan = jwt.sign({ id: 999999 }, process.env.JWT_SECRET);
    for (const token of [forged, expired, orphan]) {
      const res = await request(app).get('/api/v1/auth/me').set('Cookie', `token=${token}`);
      expect(res.status).toBe(401);
    }
  });

  test('logout clears the cookie', async () => {
    const agent = await loginAs(await createUser());
    const res = await agent.post('/api/v1/auth/logout');
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/token=;/);
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });
});

describe('CSRF origin check', () => {
  test('blocks state-changing requests from an unknown site', async () => {
    const agent = await loginAs(await createUser());
    const res = await agent.post('/api/v1/auth/logout').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Request origin is not allowed');
  });

  test('allows the configured frontend, same-origin and requests without Origin', async () => {
    const agent = await loginAs(await createUser());
    expect((await agent.post('/api/v1/auth/logout').set('Origin', 'http://localhost:3000')).status).toBe(200);
    expect((await request(app).post('/api/v1/auth/logout')).status).toBe(200);
  });

  test('GET requests are never blocked by origin', async () => {
    const agent = await loginAs(await createUser());
    expect((await agent.get('/api/v1/auth/me').set('Origin', 'https://evil.example')).status).toBe(200);
  });
});

describe('CORS', () => {
  test('returns credentialed CORS headers only for the configured frontend', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:3000');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(ok.headers['access-control-allow-credentials']).toBe('true');

    const other = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('GET /api/v1/auth/session', () => {
  test('answers 200 with user null when signed out or the cookie is invalid', async () => {
    const anon = await request(app).get('/api/v1/auth/session');
    expect(anon.status).toBe(200);
    expect(anon.body.data.user).toBeNull();

    const bad = await request(app).get('/api/v1/auth/session').set('Cookie', 'token=garbage');
    expect(bad.status).toBe(200);
    expect(bad.body.data.user).toBeNull();
  });

  test('returns the signed-in user without the password hash', async () => {
    const user = await createUser({ role: 'LEADER' });
    const agent = await loginAs(user);
    const res = await agent.get('/api/v1/auth/session');
    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({ id: user.id, name: user.name, email: user.email, role: 'LEADER' });
  });
});
