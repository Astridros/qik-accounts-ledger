import request from 'supertest';
import { E2eApp } from './e2e-app';

export interface GraphqlError {
  message: string;
  path?: string[];
  extensions: {
    code: string;
    details?: { field: string; messages: string[] }[];
  };
}

export interface GraphqlBody<T> {
  data?: T | null;
  errors?: GraphqlError[];
}

export interface RegisteredUser {
  accessToken: string;
  user: { id: string };
}

interface GraphqlOptions {
  variables?: Record<string, unknown>;
  token?: string;
}

export function graphqlRequest(
  app: E2eApp,
  query: string,
  { variables, token }: GraphqlOptions = {},
) {
  const call = request(app.getHttpServer()).post('/graphql');
  if (token) {
    call.set('Authorization', `Bearer ${token}`);
  }
  return call.send({ query, variables });
}

export async function registerUser(
  app: E2eApp,
  email: string,
  fullName = 'Ana Pérez',
): Promise<RegisteredUser> {
  const response = await request(app.getHttpServer())
    .post('/auth/register')
    .send({ email, password: 'Secreta123', fullName })
    .expect(201);
  return response.body as RegisteredUser;
}
