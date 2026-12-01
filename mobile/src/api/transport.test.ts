import {
  fetchMock,
  installFetchMock,
  jsonResponse,
  NETWORK_FAILURES,
} from '../../test/fetch';
import { ApiError } from './errors';
import { fetchOrNetworkError } from './transport';

describe('fetchOrNetworkError', () => {
  beforeEach(installFetchMock);

  it.each(NETWORK_FAILURES)(
    'turns a %s into NETWORK_ERROR',
    async (_runtime, failure) => {
      fetchMock.mockRejectedValueOnce(failure());

      const rejection = fetchOrNetworkError('http://api.test/graphql');

      await expect(rejection).rejects.toBeInstanceOf(ApiError);
      await expect(rejection).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    },
  );

  it('returns any HTTP response, error statuses included, for the caller to read', async () => {
    const response = jsonResponse(503, { code: 'INTERNAL_SERVER_ERROR' });
    fetchMock.mockResolvedValueOnce(response);

    await expect(fetchOrNetworkError('http://api.test/health')).resolves.toBe(
      response,
    );
  });

  it('rethrows the failure of a request its caller aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const failure = NETWORK_FAILURES[0]![1]();
    fetchMock.mockRejectedValueOnce(failure);

    await expect(
      fetchOrNetworkError('http://api.test/graphql', {
        signal: controller.signal,
      }),
    ).rejects.toBe(failure);
  });
});
