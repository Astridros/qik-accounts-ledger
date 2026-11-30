import {
  API,
  AUTH_RESPONSE,
  fetchMock,
  installFetchMock,
  jsonResponse,
  networkFailure,
  sentBody,
} from '../../test/fetch';
import { login, register } from './auth-client';

const credentials = { email: 'ana@example.com', password: 'Secreta123' };

describe('auth client', () => {
  beforeEach(installFetchMock);

  it('logs in with a JSON POST and returns the token and the user', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, AUTH_RESPONSE));

    const session = await login(credentials);

    expect(session).toEqual({
      accessToken: 'token-123',
      user: AUTH_RESPONSE.user,
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${API}/auth/login`);
    expect(init).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(sentBody()).toEqual(credentials);
  });

  it('registers sending only email, password and full name', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(201, AUTH_RESPONSE));
    const input = { ...credentials, fullName: 'Ana Pérez', extra: 'x' };

    await register(input);

    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/auth/register`);
    expect(sentBody()).toEqual({
      email: 'ana@example.com',
      password: 'Secreta123',
      fullName: 'Ana Pérez',
    });
  });

  it.each([
    [401, 'UNAUTHENTICATED'],
    [409, 'CONFLICT'],
    [429, 'TOO_MANY_REQUESTS'],
  ])('rejects a %i with the backend code', async (status, code) => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(status, { code, message: 'Technical' }),
    );

    await expect(login(credentials)).rejects.toMatchObject({ code });
  });

  it('rejects with the validation details of a 400', async () => {
    const details = [{ field: 'password', messages: ['too short'] }];
    fetchMock.mockResolvedValueOnce(
      jsonResponse(400, {
        code: 'BAD_USER_INPUT',
        message: 'Validation failed',
        details,
      }),
    );

    await expect(register({ ...credentials, fullName: 'A' })).rejects.toEqual(
      expect.objectContaining({ code: 'BAD_USER_INPUT', details }),
    );
  });

  it('rejects with NETWORK_ERROR when the server is unreachable', async () => {
    fetchMock.mockImplementationOnce(networkFailure);

    await expect(login(credentials)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('rejects a response that is not JSON by its status', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('<html>Bad gateway</html>', { status: 502 }),
    );

    await expect(login(credentials)).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
    });
  });

  it('aborts a request that takes longer than 15 seconds', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })),
          );
        }),
    );

    const pending = login(credentials);
    jest.advanceTimersByTime(15_000);

    await expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' });
    jest.useRealTimers();
  });
});
