import { CombinedGraphQLErrors } from '@apollo/client/errors';
import {
  API,
  fetchMock,
  installFetchMock,
  jsonResponse,
  NETWORK_FAILURES,
} from '../../test/fetch';
import { createApolloClient } from './apollo-client';
import { messageFor } from './error-messages';
import { ME_QUERY } from './operations/me';

const ME = {
  __typename: 'User',
  id: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
  email: 'ana@example.com',
  fullName: 'Ana Pérez',
};

function errorResponse(code: string) {
  return jsonResponse(200, {
    data: null,
    errors: [{ message: 'Technical', extensions: { code } }],
  });
}

// Apollo normalizes header names to lowercase before calling fetch.
function sentHeaders(): Record<string, string> {
  return fetchMock.mock.calls[0]![1].headers as Record<string, string>;
}

describe('createApolloClient', () => {
  const onUnauthenticated = jest.fn();

  const clientWith = (token: string | null) =>
    createApolloClient({ getToken: () => token, onUnauthenticated });

  beforeEach(() => {
    installFetchMock();
    onUnauthenticated.mockReset();
  });

  it('sends the token as a Bearer header to the GraphQL endpoint', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { data: { me: ME } }));

    const result = await clientWith('token-123').query({ query: ME_QUERY });

    expect(result.data?.me.fullName).toBe('Ana Pérez');
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/graphql`);
    expect(sentHeaders()).toMatchObject({
      authorization: 'Bearer token-123',
    });
  });

  it('sends no Authorization header without a token', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { data: { me: ME } }));

    await clientWith(null).query({ query: ME_QUERY });

    expect(sentHeaders()).not.toHaveProperty('authorization');
  });

  it('ends the session when the backend answers UNAUTHENTICATED', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse('UNAUTHENTICATED'));

    await expect(
      clientWith('expired').query({ query: ME_QUERY }),
    ).rejects.toBeInstanceOf(CombinedGraphQLErrors);
    expect(onUnauthenticated).toHaveBeenCalledTimes(1);
  });

  it('keeps the session on any other error', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse('INTERNAL_SERVER_ERROR'));

    await expect(
      clientWith('token-123').query({ query: ME_QUERY }),
    ).rejects.toBeDefined();
    expect(onUnauthenticated).not.toHaveBeenCalled();
  });

  it.each(NETWORK_FAILURES)(
    'reports a %s through Apollo as a connection problem',
    async (_runtime, failure) => {
      fetchMock.mockRejectedValueOnce(failure());

      const error: unknown = await clientWith('token-123')
        .query({ query: ME_QUERY })
        .catch((caught: unknown) => caught);

      expect(error).toMatchObject({ code: 'NETWORK_ERROR' });
      expect(messageFor(error)).toBe(
        'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
      );
      expect(onUnauthenticated).not.toHaveBeenCalled();
    },
  );
});
