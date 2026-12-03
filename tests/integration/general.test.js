const { app, prisma, request, resetDb, createUser, loginAs } = require('../helpers');

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('general API behaviour', () => {
  test('GET /api/health reports the database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'connected' });
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Route not found: GET /api/v1/nope' });
  });

  test('malformed JSON returns 400, not 500', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('ids beyond the database integer range return 400, not 500', async () => {
    const agent = await loginAs(await createUser());
    const res = await agent.get('/api/v1/projects/99999999999');
    expect(res.status).toBe(400);
  });

  test('API documentation is served', async () => {
    const spec = await request(app).get('/api/docs/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toMatch(/^3\./);
    const ui = await request(app).get('/api/docs/');
    expect(ui.status).toBe(200);
    expect(ui.text).toMatch(/swagger/i);
  });
});
