import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('HTTP base (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('reports PostgreSQL and Redis as up', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(response.body).toEqual({
        status: 'ok',
        checks: { database: 'up', redis: 'up' },
      });
    });

    it('generates a request id when the client sends none', async () => {
      const response = await request(app.getHttpServer()).get('/health');

      expect(response.headers['x-request-id']).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    });

    it('echoes a well-formed client request id', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .set('X-Request-Id', 'client-trace-0001');

      expect(response.headers['x-request-id']).toBe('client-trace-0001');
    });

    it('replaces a malformed client request id', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .set('X-Request-Id', 'bad id with spaces');

      expect(response.headers['x-request-id']).not.toBe('bad id with spaces');
    });
  });

  describe('error format', () => {
    it('answers unknown routes with NOT_FOUND', async () => {
      const response = await request(app.getHttpServer())
        .get('/does-not-exist')
        .expect(404);

      expect(response.body).toEqual({
        code: 'NOT_FOUND',
        message: expect.any(String) as string,
      });
    });

    it('answers malformed JSON with BAD_USER_INPUT and no internals', async () => {
      const response = await request(app.getHttpServer())
        .post('/health')
        .set('Content-Type', 'application/json')
        .send('{"broken":')
        .expect(400);

      expect(response.body).toEqual({
        code: 'BAD_USER_INPUT',
        message: expect.any(String) as string,
      });
      expect(response.headers['x-request-id']).toBeDefined();
      expect(JSON.stringify(response.body)).not.toMatch(
        /at \w+ \(|node_modules/,
      );
    });
  });
});
