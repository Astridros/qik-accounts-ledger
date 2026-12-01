import {
  API,
  AUTH_RESPONSE,
  fetchMock,
  installFetchMock,
  jsonResponse,
  NETWORK_FAILURES,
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

  it.each(NETWORK_FAILURES)(
    'rejects with NETWORK_ERROR when fetch fails with a %s',
    async (_runtime, failure) => {
      fetchMock.mockRejectedValueOnce(failure());

      await expect(login(credentials)).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
      });
    },
  );

  it('rejects a response that is not JSON by its status', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('<html>Bad gateway</html>', { status: 502 }),
    );

    await expect(login(credentials)).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
    });
  });

  // On abort each runtime rejects differently (expo/fetch with a FetchError,
  // not an AbortError), so the timeout must not depend on that shape.
  it.each(NETWORK_FAILURES)(
    'reports TIMEOUT after 15 seconds even if the abort rejects with a %s',
    async (_runtime, failure) => {
      jest.useFakeTimers();
      fetchMock.mockImplementationOnce(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(failure()));
          }),
      );

      const pending = login(credentials);
      jest.advanceTimersByTime(15_000);

      await expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' });
      jest.useRealTimers();
    },
  );
});
