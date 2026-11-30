import {
  ApolloClient,
  ApolloLink,
  HttpLink,
  InMemoryCache,
} from '@apollo/client';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { SetContextLink } from '@apollo/client/link/context';
import { ErrorLink } from '@apollo/client/link/error';
import { GRAPHQL_URL } from './config';

export interface ApolloClientOptions {
  /** Read on every operation, so a new token never needs a new client. */
  getToken: () => string | null;
  /** Called when the backend rejects the token; the session must end. */
  onUnauthenticated: () => void;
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
      new HttpLink({ uri: GRAPHQL_URL }),
    ]),
    cache: new InMemoryCache(),
  });
}
