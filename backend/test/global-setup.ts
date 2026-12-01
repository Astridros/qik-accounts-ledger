import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { validateEnv } from '../src/config/env.validation';
import { buildDataSourceOptions } from '../src/database/database.options';
import { resolveTestEnv } from './test-env';

export default async function globalSetup(): Promise<void> {
  const dataSource = new DataSource(
    buildDataSourceOptions(validateEnv(resolveTestEnv())),
  );
  await dataSource.initialize();
  try {
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}
