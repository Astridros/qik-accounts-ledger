import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { REDIS_CLIENT } from '../../src/redis/redis.constants';

// The default type parameter is Node's http.Server, which supertest accepts.
export type E2eApp = NestExpressApplication;

export async function createE2eApp(): Promise<E2eApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<E2eApp>();
  configureApp(app);
  await app.init();
  return app;
}

/** Wipes the test database tables and the test Redis index (rate limit counters, caches). */
export async function resetState(app: E2eApp): Promise<void> {
  await app
    .get(DataSource)
    .query('TRUNCATE TABLE "transactions", "accounts", "users"');
  await app.get<Redis>(REDIS_CLIENT).flushdb();
}
