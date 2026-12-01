export const API = 'http://api.test';

export const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();

type Reply = () => Response | Promise<Response>;

const routes = new Map<string, Reply[]>();
const calls: string[] = [];
const unexpected: string[] = [];

export function installFetchMock(): void {
  fetchMock.mockReset();
  routes.clear();
  calls.length = 0;
  unexpected.length = 0;
  globalThis.fetch = fetchMock as unknown as typeof fetch;
}

/** REST path, or the operationName of a GraphQL request. */
function routeOf(url: string, init?: RequestInit): string {
  if (url.endsWith('/graphql')) {
    const body = JSON.parse(String(init?.body)) as { operationName?: string };
    return body.operationName ?? 'anonymous GraphQL operation';
  }
  return new URL(url).pathname;
}

/**
 * Answers each request by its route instead of by call order, which is not
 * fixed when screens run several queries at once. Each route answers its
 * replies in order and keeps repeating the last one.
 */
export function mockApi(table: Record<string, Reply | Reply[]>): void {
  for (const [route, replies] of Object.entries(table)) {
    routes.set(route, Array.isArray(replies) ? [...replies] : [replies]);
  }
  fetchMock.mockImplementation(async (url, init) => {
    const route = routeOf(url, init);
    calls.push(route);
    const queue = routes.get(route);
    if (!queue?.length) {
      unexpected.push(route);
      throw new Error(`No mocked reply for ${route}`);
    }
    const reply = queue.length > 1 ? queue.shift()! : queue[0]!;
    return reply();
  });
}

export function callsTo(route: string): number {
  return calls.filter((call) => call === route).length;
}

/** Routes requested without a mocked reply since the last call; checked after every test. */
export function takeUnexpectedRequests(): string[] {
  return unexpected.splice(0);
}

/** The parsed bodies of every request sent to a route, in order. */
export function bodiesTo(route: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([url, init]) => routeOf(url, init) === route)
    .map(([, init]) => JSON.parse(String(init.body)) as unknown);
}

/** The parsed body of the last request sent to a route. */
export function lastBodyTo(route: string): unknown {
  return bodiesTo(route).at(-1);
}

/** Headers of the last request sent to a route; Apollo lowercases their names. */
export function lastHeadersTo(route: string): Record<string, string> {
  const call = [...fetchMock.mock.calls]
    .reverse()
    .find(([url, init]) => routeOf(url, init) === route);
  return (call?.[1].headers ?? {}) as Record<string, string>;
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

/** Headers of the n-th fetch call; Apollo lowercases their names. */
export function sentHeaders(call: number): Record<string, string> {
  return (fetchMock.mock.calls[call]?.[1].headers ?? {}) as Record<
    string,
    string
  >;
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

export function graphqlData(data: unknown): Response {
  return jsonResponse(200, { data });
}

export function meResponse(user = AUTH_RESPONSE.user): Response {
  return graphqlData({ me: { __typename: 'User', ...user } });
}

/** A GraphQL answer with an error, as the backend sends it (HTTP 200). */
export function graphqlErrorResponse(code: string): Response {
  return jsonResponse(200, {
    data: null,
    errors: [{ message: 'Technical message', extensions: { code } }],
  });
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

export function networkFailure(): Promise<Response> {
  return Promise.reject(NETWORK_FAILURES[0]![1]());
}
