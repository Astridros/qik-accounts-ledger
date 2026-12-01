import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { EnvironmentVariables } from '../config/env.validation';

type DatabaseEnv = Pick<
  EnvironmentVariables,
  'DB_HOST' | 'DB_PORT' | 'DB_USERNAME' | 'DB_PASSWORD' | 'DB_NAME'
>;

const LOCK_TIMEOUT_MS = 5000;

// Paths are relative to this file so they resolve both from src (Jest) and dist (CLI and app).
export function buildDataSourceOptions(env: DatabaseEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    // gen_random_uuid() is built into PostgreSQL 13+, so no extension is ever installed.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    synchronize: false,
    migrationsRun: false,
    extra: {
      connectionTimeoutMillis: 5000,
      // Bounds every wait for a row or advisory lock, so a stuck holder cannot pile up requests.
      lock_timeout: LOCK_TIMEOUT_MS,
    },
  };
}
