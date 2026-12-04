const { validateEnv, getAllowedOrigins } = require('../../src/config/env');

describe('environment validation', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  test('accepts the test configuration', () => {
    expect(() => validateEnv()).not.toThrow();
  });

  test('reports every missing or invalid variable at once', () => {
    process.env.DATABASE_URL = 'mysql://nope';
    delete process.env.JWT_SECRET;
    expect(() => validateEnv()).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
  });

  test('production requires a long JWT secret and CLIENT_URL', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'short';
    delete process.env.CLIENT_URL;
    expect(() => validateEnv()).toThrow(/at least 32 characters[\s\S]*CLIENT_URL/);
  });

  test('CLIENT_URL accepts a comma-separated list and ignores trailing slashes', () => {
    process.env.CLIENT_URL = 'https://app.example.com/, http://localhost:5173';
    expect(getAllowedOrigins()).toEqual(['https://app.example.com', 'http://localhost:5173']);
  });
});
