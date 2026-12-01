import { ApolloClient, ApolloLink, HttpLink } from '@apollo/client';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { SetContextLink } from '@apollo/client/link/context';
import { ErrorLink } from '@apollo/client/link/error';
import { AppCache, createAppCache } from './apollo-cache';
import { GRAPHQL_URL } from './config';
import { fetchOrNetworkError } from './transport';

export interface ApolloClientOptions {
  /** Read on every operation, so a new token never needs a new client. */
  getToken: () => string | null;
  /** Called when the backend rejects the token; the session must end. */
  onUnauthenticated: () => void;
  /** The app's cache, persisted by the caller; a fresh one if left out. */
  cache?: AppCache;
}

function isUnauthenticated(error: unknown): boolean {
  return (
    CombinedGraphQLErrors.is(error) &&
    error.errors.some((e) => e.extensions?.code === 'UNAUTHENTICATED')
  );
}

export function createApolloClient({
  getToken,
  onUnauthenticated,
  cache = createAppCache(),
}: ApolloClientOptions): ApolloClient {
  const authLink = new SetContextLink(({ headers }) => {
    const token = getToken();
    return token
      ? { headers: { ...headers, Authorization: `Bearer ${token}` } }
      : {};
  });

  const errorLink = new ErrorLink(({ error }) => {
    if (isUnauthenticated(error)) {
      onUnauthenticated();
    }
  });

  return new ApolloClient({
    link: ApolloLink.from([
      authLink,
      errorLink,
      // HttpLink passes a rejected fetch through to useQuery unchanged, so the
      // transport turns it into an ApiError before Apollo sees it.
      new HttpLink({ uri: GRAPHQL_URL, fetch: fetchOrNetworkError }),
    ]),
    cache,
    // A refetch after a write must be its own request: deduplicated, it would
    // join a read still in flight from before the write and show stale data.
    // Every query here has a single consumer, so nothing is lost without it.
    queryDeduplication: false,
  });
}
