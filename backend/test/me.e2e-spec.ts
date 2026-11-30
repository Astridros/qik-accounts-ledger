import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createE2eApp, E2eApp, resetState } from './support/e2e-app';

const ME_QUERY = 'query Me { me { id email fullName } }';

interface GraphqlBody {
  data?: { me?: { id: string; email: string; fullName: string } } | null;
  errors?: { message: string; extensions: { code: string } }[];
}

function base64Url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

describe('GraphQL me (e2e)', () => {
  let app: E2eApp;
  let jwtService: JwtService;

  const graphql = (query: string, token?: string) => {
    const call = request(app.getHttpServer()).post('/graphql');
    if (token) {
      call.set('Authorization', `Bearer ${token}`);
    }
    return call.send({ query });
  };

  const expectUnauthenticated = async (token?: string) => {
    const response = await graphql(ME_QUERY, token).expect(200);
    const body = response.body as GraphqlBody;

    expect(body.data).toBeNull();
    expect(body.errors).toEqual([
      expect.objectContaining({
        message: 'Authentication required',
        extensions: { code: 'UNAUTHENTICATED' },
      }),
    ]);
  };

  beforeAll(async () => {
    app = await createE2eApp();
    jwtService = app.get(JwtService);
  });

  beforeEach(async () => {
    await resetState(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const registerUser = async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'ana@example.com',
        password: 'Secreta123',
        fullName: 'Ana Pérez',
      })
      .expect(201);
    return response.body as { accessToken: string; user: { id: string } };
  };

  it('returns the authenticated user', async () => {
    const { accessToken, user } = await registerUser();

    const response = await graphql(ME_QUERY, accessToken).expect(200);

    expect(response.body).toEqual({
      data: {
        me: { id: user.id, email: 'ana@example.com', fullName: 'Ana Pérez' },
      },
    });
  });

  it('accepts the bearer scheme in any case', async () => {
    const { accessToken } = await registerUser();

    const response = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', `bearer ${accessToken}`)
      .send({ query: ME_QUERY })
      .expect(200);

    expect(response.body).toMatchObject({
      data: { me: { email: 'ana@example.com' } },
    });
  });

  it('rejects a request without a token', async () => {
    await expectUnauthenticated();
  });

  it('rejects a malformed token', async () => {
    await expectUnauthenticated('not-a-jwt');
  });

  it('rejects a token signed with another secret', async () => {
    const forged = new JwtService({
      secret: 'some-other-secret-that-is-long-enough-123',
    }).sign({ sub: randomUUID() });

    await expectUnauthenticated(forged);
  });

  it('rejects an unsigned token (alg none)', async () => {
    const unsigned = `${base64Url({ alg: 'none', typ: 'JWT' })}.${base64Url({ sub: randomUUID() })}.`;

    await expectUnauthenticated(unsigned);
  });

  it('rejects an expired token', async () => {
    const expired = jwtService.sign({
      sub: randomUUID(),
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    await expectUnauthenticated(expired);
  });

  it('rejects a valid token whose user no longer exists', async () => {
    await expectUnauthenticated(jwtService.sign({ sub: randomUUID() }));
  });

  it('rejects a token whose subject is not a user id', async () => {
    await expectUnauthenticated(jwtService.sign({ sub: 'admin' }));
  });

  it('answers an invalid query with BAD_USER_INPUT', async () => {
    const response = await graphql('query { me { password } }').expect(400);
    const body = response.body as GraphqlBody;

    expect(body.errors?.[0].extensions).toEqual({ code: 'BAD_USER_INPUT' });
  });

  it('never exposes stack traces or SQL in errors', async () => {
    const responses = await Promise.all([
      graphql(ME_QUERY, 'not-a-jwt'),
      graphql('query { me { password } }'),
      graphql('{ me '),
    ]);

    for (const response of responses) {
      const serialized = JSON.stringify(response.body);
      expect(serialized).not.toMatch(
        /stacktrace|node_modules|at \w+ \(|SELECT|INSERT|relation "/i,
      );
    }
  });
});
