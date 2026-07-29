const { execSync } = require('child_process');

const DEFAULT_TEST_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/demodb_test?schema=public';

module.exports = async function globalSetup() {
  const databaseUrl = process.env.TEST_DATABASE_URL || DEFAULT_TEST_DATABASE_URL;

  // Propagates to test worker processes: Jest spawns workers only after
  // globalSetup resolves, inheriting process.env as it stands at that point.
  process.env.DATABASE_URL = databaseUrl;
  process.env.NODE_ENV = 'test';

  execSync('npx prisma db push --accept-data-loss', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
};
