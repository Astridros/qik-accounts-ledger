import { User } from '../domain/user';
import { AuthResponseDto } from './api-types';
import { API_URL } from './config';
import { ApiError, fromErrorResponse, toApiError } from './errors';
import { toUser } from './mappers';
import { fetchOrNetworkError } from './transport';

const TIMEOUT_MS = 15_000;

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
}

export interface AuthSession {
  accessToken: string;
  user: User;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function post(path: string, body: object): Promise<AuthSession> {
  const controller = new AbortController();
  // Our own flag, because the error of an aborted fetch differs between runtimes.
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  try {
    const response = await fetchOrNetworkError(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = await readJson(response);
    if (!response.ok) {
      throw fromErrorResponse(response.status, json);
    }
    const session = json as AuthResponseDto;
    return { accessToken: session.accessToken, user: toUser(session.user) };
  } catch (error) {
    throw timedOut ? new ApiError('TIMEOUT') : toApiError(error);
  } finally {
    clearTimeout(timer);
  }
}

// Bodies are built field by field so nothing else (like a password confirmation) is ever sent.
export function login(input: LoginInput): Promise<AuthSession> {
  return post('/auth/login', { email: input.email, password: input.password });
}

export function register(input: RegisterInput): Promise<AuthSession> {
  return post('/auth/register', {
    email: input.email,
    password: input.password,
    fullName: input.fullName,
  });
}
