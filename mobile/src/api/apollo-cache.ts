import { InMemoryCache, Reference } from '@apollo/client';

interface CachedTransactionPage {
  items: Reference[];
  pageInfo: unknown;
}

/**
 * The app's cache. Shared by the real client and by the tests, so the tests
 * exercise the same normalization, redirects and pagination as the app.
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
          transactions: {
            // One list per account and filter: changing a filter starts over
            // at its own first page.
            keyArgs: ['accountId', 'filter'],
            // A first page (no cursor: first load, refresh, refetch) replaces
            // the list; a page after a cursor is appended without repeating ids.
            merge(
              existing: CachedTransactionPage | undefined,
              incoming: CachedTransactionPage,
              { args, readField },
            ) {
              if (!existing || !args?.after) {
                return incoming;
              }
              const seen = new Set(
                existing.items.map((ref) => readField<string>('id', ref)),
              );
              return {
                ...incoming,
                items: [
                  ...existing.items,
                  ...incoming.items.filter(
                    (ref) => !seen.has(readField<string>('id', ref)),
                  ),
                ],
              };
            },
          },
        },
      },
    },
  });
}
