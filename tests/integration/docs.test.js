// Every documented endpoint must exist, and every mounted endpoint must be documented.
const fs = require('fs');
const path = require('path');
const spec = require('../../src/docs/openapi');
const { app, prisma, request } = require('../helpers');

afterAll(() => prisma.$disconnect());

const toExpress = (p) => p.replace(/{(\w+)}/g, '1');

test('every documented operation is routed (no "Route not found")', async () => {
  for (const [p, methods] of Object.entries(spec.paths)) {
    for (const method of Object.keys(methods)) {
      const res = await request(app)[method](toExpress(p));
      expect([method, p, res.body.message]).not.toEqual([method, p, expect.stringMatching(/^Route not found/)]);
    }
  }
});

test('every route declared in src/routes is documented', () => {
  const mounts = {
    'auth.routes.js': '/api/v1/auth',
    'admin.routes.js': '/api/v1/admin',
    'user.routes.js': '/api/v1/users',
    'skill.routes.js': '/api/v1/skills',
    'project.routes.js': '/api/v1/projects',
    'invitation.routes.js': '/api/v1/invitations',
    'notification.routes.js': '/api/v1/notifications',
    'analytics.routes.js': '/api/v1/analytics',
    'team.routes.js': '/api/v1/projects/:id',
    'task.routes.js': '/api/v1/projects/:id/tasks',
    'message.routes.js': '/api/v1/projects/:id/messages',
    'attachment.routes.js': '/api/v1/projects/:id/attachments',
  };
  const documented = new Set(
    Object.entries(spec.paths).flatMap(([p, m]) => Object.keys(m).map((verb) => `${verb} ${p.replace(/{(\w+)}/g, ':$1')}`))
  );
  const normalise = (s) => s.replace(/:\w+/g, ':x').replace(/\/$/, '');
  const documentedNorm = new Set([...documented].map(normalise));

  const missing = [];
  for (const [file, base] of Object.entries(mounts)) {
    const src = fs.readFileSync(path.join(__dirname, '../../src/routes', file), 'utf8');
    for (const [, verb, route] of src.matchAll(/router\.(get|post|put|patch|delete)\('([^']*)'/g)) {
      const full = normalise(`${verb} ${base}${route === '/' ? '' : route}`);
      if (!documentedNorm.has(full)) missing.push(full);
    }
  }
  expect(missing).toEqual([]);
});
