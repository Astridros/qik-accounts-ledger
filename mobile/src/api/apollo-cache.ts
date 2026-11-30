import { InMemoryCache } from '@apollo/client';

/**
 * The app's cache. Shared by the real client and by the tests, so the tests
 * exercise the same normalization and cache redirects as the app.
 */
export function createAppCache(): InMemoryCache {
  return new InMemoryCache({
    typePolicies: {
      // It has no id of its own; one summary per account.
      BalanceSummary: { keyFields: ['accountId'] },
      Query: {
        fields: {
          // The detail of an account already listed renders at once from the
          // list entry, while the network request refreshes it.
          account: {
            read(existing, { args, toReference }) {
              const id: unknown = args?.id;
              return (
                existing ??
                (typeof id === 'string'
                  ? toReference({ __typename: 'Account', id })
                  : undefined)
              );
            },
          },
        },
      },
    },
  });
}
