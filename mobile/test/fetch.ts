export const API = 'http://api.test';

export const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();

export function installFetchMock(): void {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Body sent in the n-th fetch call, parsed. */
export function sentBody(call = 0): unknown {
  return JSON.parse(String(fetchMock.mock.calls[call]?.[1].body));
}

export const AUTH_RESPONSE = {
  accessToken: 'token-123',
  expiresIn: 3600,
  user: {
    id: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
    email: 'ana@example.com',
    fullName: 'Ana Pérez',
  },
};

export function meResponse(user = AUTH_RESPONSE.user): Response {
  return jsonResponse(200, { data: { me: { __typename: 'User', ...user } } });
}

/** A GraphQL answer with an error, as the backend sends it (HTTP 200). */
export function graphqlErrorResponse(code: string): Response {
  return jsonResponse(200, {
    data: null,
    errors: [{ message: 'Technical message', extensions: { code } }],
  });
}

/** Headers of the n-th fetch call; Apollo lowercases their names. */
export function sentHeaders(call: number): Record<string, string> {
  return (fetchMock.mock.calls[call]?.[1].headers ?? {}) as Record<
    string,
    string
  >;
}

const { FetchError } = jest.requireActual<
  typeof import('expo/src/winter/fetch/FetchErrors')
>('expo/src/winter/fetch/FetchErrors');

/**
 * How the global fetch rejects when the server cannot be reached, in each
 * runtime the app can run on. Expo installs expo/fetch as the global fetch,
 * which rejects with its own FetchError ("fetch failed: ...", name "Error");
 * React Native's whatwg-fetch (with EXPO_PUBLIC_USE_RN_FETCH) rejects with a
 * TypeError. The first one is the real class from the installed Expo SDK.
 */
export const NETWORK_FAILURES: readonly [string, () => Error][] = [
  [
    'expo/fetch FetchError',
    () =>
      FetchError.createFromError(
        new Error('Failed to connect to /10.0.2.2:3000'),
      ),
  ],
  ['whatwg-fetch TypeError', () => new TypeError('Network request failed')],
];
