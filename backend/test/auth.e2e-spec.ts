import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { EnvironmentVariables } from '../src/config/env.validation';
import { createE2eApp, E2eApp, resetState } from './support/e2e-app';

const credentials = {
  email: 'ana.perez@example.com',
  password: 'Secreta123',
};
const registration = { ...credentials, fullName: 'Ana Pérez' };

interface AuthBody {
  accessToken: string;
  expiresIn: number;
  user: Record<string, unknown>;
}

describe('Auth (e2e)', () => {
  let app: E2eApp;

  const register = (body: object) =>
    request(app.getHttpServer()).post('/auth/register').send(body);
  const login = (body: object) =>
    request(app.getHttpServer()).post('/auth/login').send(body);

  beforeAll(async () => {
    app = await createE2eApp();
  });

  beforeEach(async () => {
    await resetState(app);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('creates the user and returns a token with the public profile only', async () => {
      const response = await register({
        ...registration,
        email: '  Ana.Perez@Example.COM ',
        fullName: '  Ana Pérez ',
      }).expect(201);
      const body = response.body as AuthBody;

      expect(body).toEqual({
        accessToken: expect.any(String) as string,
        expiresIn: app
          .get(ConfigService<EnvironmentVariables, true>)
          .get('JWT_EXPIRES_IN_SECONDS', { infer: true }),
        user: {
          id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
          email: 'ana.perez@example.com',
          fullName: 'Ana Pérez',
        },
      });
      expect(JSON.stringify(body)).not.toMatch(/password|hash/i);
    });

    it('answers CONFLICT for an email already registered in another case', async () => {
      await register(registration).expect(201);

      const response = await register({
        ...registration,
        email: 'ANA.PEREZ@example.com',
      }).expect(409);

      expect(response.body).toEqual({
        code: 'CONFLICT',
        message: 'Email is already registered',
      });
    });

    it.each([
      ['email', { email: 'not-an-email' }],
      ['password', { password: 'Short1' }],
      ['password', { password: 'OnlyLetters' }],
      ['password', { password: '1234567890' }],
      // 37 characters but 73 bytes: over the bcrypt limit.
      ['password', { password: `${'ñ'.repeat(36)}1` }],
      ['fullName', { fullName: '   ' }],
      ['fullName', { fullName: 'a'.repeat(101) }],
    ])('rejects an invalid %s with field details', async (field, override) => {
      const response = await register({
        ...registration,
        ...override,
      }).expect(400);

      expect(response.body).toMatchObject({
        code: 'BAD_USER_INPUT',
        message: 'Validation failed',
      });
      expect(response.body).toHaveProperty(
        'details',
        expect.arrayContaining([expect.objectContaining({ field })]),
      );
    });

    it.each([
      [
        'fullName',
        { fullName: 'Ana\u0000Pérez' },
        'fullName must not contain control characters',
      ],
      [
        'password',
        { password: 'Secreta123\u0000tail' },
        'password must not contain null characters',
      ],
    ])(
      'rejects a null character in %s before reaching the database',
      async (field, override, message) => {
        const response = await register({
          ...registration,
          ...override,
        }).expect(400);

        expect(response.body).toEqual({
          code: 'BAD_USER_INPUT',
          message: 'Validation failed',
          details: [{ field, messages: [message] }],
        });
        expect(await app.get(DataSource).query('SELECT id FROM users')).toEqual(
          [],
        );
      },
    );

    it('rejects fields that are not part of the contract', async () => {
      const response = await register({
        ...registration,
        passwordHash: 'x',
      }).expect(400);

      expect(response.body).toMatchObject({
        code: 'BAD_USER_INPUT',
        details: [{ field: 'passwordHash' }],
      });
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await register(registration).expect(201);
    });

    it('returns a token for valid credentials', async () => {
      const response = await login(credentials).expect(200);
      const body = response.body as AuthBody;

      expect(body.accessToken).toEqual(expect.any(String));
      expect(body.user).toEqual({
        id: expect.any(String) as string,
        email: credentials.email,
        fullName: registration.fullName,
      });
    });

    it('normalizes the email: different case and surrounding spaces', async () => {
      const response = await login({
        ...credentials,
        email: '  ANA.Perez@EXAMPLE.com  ',
      }).expect(200);

      expect((response.body as AuthBody).user.email).toBe(credentials.email);
    });

    it('answers a wrong password and an unknown email identically', async () => {
      const wrongPassword = await login({
        ...credentials,
        password: 'Incorrecta1',
      }).expect(401);
      const unknownEmail = await login({
        ...credentials,
        email: 'nobody@example.com',
      }).expect(401);

      expect(wrongPassword.body).toEqual({
        code: 'UNAUTHENTICATED',
        message: 'Invalid email or password',
      });
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it('rejects a missing password as invalid input', async () => {
      const response = await login({ email: credentials.email }).expect(400);

      expect(response.body).toMatchObject({ code: 'BAD_USER_INPUT' });
    });

    it('rejects a null character in the password instead of truncating it', async () => {
      const response = await login({
        ...credentials,
        password: `${credentials.password}\u0000anything`,
      }).expect(400);

      expect(response.body).toEqual({
        code: 'BAD_USER_INPUT',
        message: 'Validation failed',
        details: [
          {
            field: 'password',
            messages: ['password must not contain null characters'],
          },
        ],
      });
    });
  });

  describe('rate limiting', () => {
    it('answers TOO_MANY_REQUESTS once the limit is exceeded', async () => {
      const limit = app
        .get(ConfigService<EnvironmentVariables, true>)
        .get('AUTH_THROTTLE_LIMIT', { infer: true });

      for (let attempt = 0; attempt < limit; attempt += 1) {
        await login(credentials).expect(401);
      }
      const response = await login(credentials).expect(429);

      expect(response.body).toEqual({
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many requests',
      });
      expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    });

    it('counts register and login separately', async () => {
      const limit = app
        .get(ConfigService<EnvironmentVariables, true>)
        .get('AUTH_THROTTLE_LIMIT', { infer: true });

      for (let attempt = 0; attempt <= limit; attempt += 1) {
        await login(credentials);
      }

      await register(registration).expect(201);
    });
  });
});
