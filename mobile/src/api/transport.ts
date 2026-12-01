import { ApiError } from './errors';

/**
 * fetch for every API call (REST and Apollo). A request that gets no HTTP
 * response at all becomes ApiError NETWORK_ERROR here, by where it failed and
 * not by what was thrown: the shape depends on the runtime (expo/fetch rejects
 * with a FetchError, whatwg-fetch with a TypeError) and can change between SDKs.
 * A request aborted by its caller is rethrown untouched: the caller knows why.
 */
export const fetchOrNetworkError: typeof fetch = async (input, init) => {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (init?.signal?.aborted) {
      throw error;
    }
    throw new ApiError('NETWORK_ERROR');
  }
};
