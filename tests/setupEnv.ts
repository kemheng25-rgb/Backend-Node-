process.env.NODE_ENV = 'test';

// Normally set by tests/globalSetup.js before workers spawn; this fallback only
// matters if a single test file is run in a way that bypasses globalSetup.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/demodb_test?schema=public';
}
