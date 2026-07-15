/**
 * Every suite runs the real application module against its own in-memory
 * database, so tests are hermetic and need no running server.
 */
process.env.JWT_SECRET = 'integration-test-secret-not-for-production';
process.env.JWT_EXPIRES_IN = '15m';
process.env.DB_PATH = ':memory:';
