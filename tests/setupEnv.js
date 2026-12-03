// Runs before every test file: point the app at the test database with test settings
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-automated-tests-only';
process.env.CLIENT_URL = 'http://localhost:3000';
process.env.DISABLE_JOBS = 'true';
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
// uploads are tested with a mocked Cloudinary; real credentials are never used in tests
delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;
