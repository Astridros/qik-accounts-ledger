import { NetworkStatus } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { mapSafely, toTransaction } from '../api/mappers';
import {
  TRANSACTIONS_QUERY,
  TransactionsQuery,
  TransactionsVariables,
} from '../api/operations/transactions';
import {
  buildTransactionFilter,
  TransactionFilters,
} from '../api/transaction-filter';
import { Account } from '../domain/account';
import { Transaction } from '../domain/transaction';

const PAGE_SIZE = 20;

export interface TransactionsState {
  /** Newest first; null until the first page arrives. */
  transactions: Transaction[] | null;
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: unknown;
  /** Failure of the last "load more"; the loaded pages stay on screen. */
  loadMoreError: unknown;
  refresh: () => void;
  loadMore: () => void;
}

function selectTransactions(data: TransactionsQuery): Transaction[] {
  return data.transactions.items.map(toTransaction);
}

/** Movements of an account, newest first, one cursor page at a time. */
export function useTransactions(
  accountId: Account['id'],
  filters: TransactionFilters,
): TransactionsState {
  const filter = buildTransactionFilter(filters);
  const variables: TransactionsVariables = filter
    ? { accountId, filter, first: PAGE_SIZE }
    : { accountId, first: PAGE_SIZE };

  const { data, loading, error, networkStatus, refetch, fetchMore } = useQuery(
    TRANSACTIONS_QUERY,
    {
      variables,
      fetchPolicy: 'cache-and-network',
      notifyOnNetworkStatusChange: true,
    },
  );
  const [loadMoreError, setLoadMoreError] = useState<unknown>(null);
  // onEndReached can fire again before the loading state re-renders.
  const fetchingMore = useRef(false);

  const mapped = useMemo(() => mapSafely(data, selectTransactions), [data]);
  const pageInfo = data?.transactions.pageInfo;
  const hasMore = !!pageInfo?.hasNextPage && !!pageInfo.endCursor;

  const loadMore = useCallback(() => {
    const after = pageInfo?.endCursor;
    if (!hasMore || !after || fetchingMore.current) return;
    fetchingMore.current = true;
    setLoadMoreError(null);
    void fetchMore({ variables: { after } })
      .catch((caught: unknown) => setLoadMoreError(caught))
      .finally(() => {
        fetchingMore.current = false;
      });
  }, [fetchMore, hasMore, pageInfo?.endCursor]);

  const refresh = useCallback(() => {
    setLoadMoreError(null);
    // A failed refetch is already reflected in `error`.
    void refetch().catch(() => undefined);
  }, [refetch]);

  return {
    transactions: mapped.value,
    loading: loading && data === undefined,
    refreshing: networkStatus === NetworkStatus.refetch,
    loadingMore: networkStatus === NetworkStatus.fetchMore,
    hasMore,
    error: mapped.error ?? error ?? null,
    loadMoreError,
    refresh,
    loadMore,
  };
}
