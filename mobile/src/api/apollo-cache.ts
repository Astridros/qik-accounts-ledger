import { Cache, InMemoryCache, Reference } from '@apollo/client';

interface CachedTransactionPage {
  items: Reference[];
  pageInfo: unknown;
}

/**
 * InMemoryCache that reports every change of its contents, so they can be
 * persisted. It hooks the public methods every change goes through: network
 * results and writeQuery/writeFragment (write), cache.modify (modify), evict
 * and reset (clearStore).
 */
export class AppCache extends InMemoryCache {
  private changeListener: (() => void) | null = null;

  onChange(listener: (() => void) | null): void {
    this.changeListener = listener;
  }

  override write(...args: Parameters<InMemoryCache['write']>) {
    const result = super.write(...args);
    this.changeListener?.();
    return result;
  }

  override modify<
    Entity extends Record<string, unknown> = Record<string, unknown>,
  >(options: Cache.ModifyOptions<Entity>): boolean {
    const changed = super.modify(options);
    if (changed) this.changeListener?.();
    return changed;
  }

  override evict(...args: Parameters<InMemoryCache['evict']>) {
    const evicted = super.evict(...args);
    if (evicted) this.changeListener?.();
    return evicted;
  }

  override async reset(...args: Parameters<InMemoryCache['reset']>) {
    await super.reset(...args);
    this.changeListener?.();
  }
}

/**
 * The app's cache. Shared by the real client and by the tests, so the tests
 * exercise the same normalization, redirects and pagination as the app.
 */
export function createAppCache(): AppCache {
  return new AppCache({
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
