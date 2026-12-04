// Applies all migrations to the test database once before the suite.
// The test database is wiped between tests, so it must be a dedicated database.
require('dotenv').config({ quiet: true });
const { execSync } = require('child_process');

module.exports = async () => {
  const url = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    throw new Error('Set TEST_DATABASE_URL to a dedicated PostgreSQL database for tests (it is wiped between tests).');
  }
  const dbName = new URL(url).pathname.slice(1);
  if (!/test/i.test(dbName) && process.env.ALLOW_NON_TEST_DB !== 'true') {
    throw new Error(
      `Refusing to run tests against "${dbName}": the database name must contain "test" because tests delete all data.`
    );
  }
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'ignore' });
};
