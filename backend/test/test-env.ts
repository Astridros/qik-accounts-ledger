import { existsSync } from 'node:fs';

/**
 * Builds the environment for the e2e tests: the app pointed at the test
 * database and Redis index. Aborts when they would collide with the
 * development ones, because the e2e suites wipe their data.
 * It does not mutate process.env, so it is safe to call more than once in
 * the same process (globalSetup and setupFiles share it under --runInBand).
 */
export function resolveTestEnv(): NodeJS.ProcessEnv {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }

  const { DB_NAME, DB_TEST_NAME, REDIS_DB, REDIS_TEST_DB } = process.env;

  if (!DB_TEST_NAME || !REDIS_TEST_DB) {
    throw new Error(
      'DB_TEST_NAME and REDIS_TEST_DB must be set to run the e2e tests',
    );
  }
  if (!/^(?:[0-9]|1[0-5])$/.test(REDIS_TEST_DB)) {
    throw new Error('REDIS_TEST_DB must be an integer between 0 and 15');
  }
  if (DB_TEST_NAME === DB_NAME) {
    throw new Error('DB_TEST_NAME must differ from DB_NAME');
  }
  if (REDIS_TEST_DB === REDIS_DB) {
    throw new Error('REDIS_TEST_DB must differ from REDIS_DB');
  }

  return {
    ...process.env,
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    DB_NAME: DB_TEST_NAME,
    REDIS_DB: REDIS_TEST_DB,
  };
}
