import {
  NetworkStatus,
  OperationVariables,
  TypedDocumentNode,
} from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { useCallback, useMemo } from 'react';
import { mapSafely } from '../api/mappers';

export interface QueryState<TValue> {
  /** Null until the first answer arrives. */
  value: TValue | null;
  /** True only while there is nothing to show yet. */
  loading: boolean;
  /** True while a pull-to-refresh is in flight. */
  refreshing: boolean;
  error: unknown;
  refresh: () => void;
}

/**
 * Query for data that can change outside this device (balances move with
 * transactions recorded elsewhere): cache-and-network renders the cached copy
 * at once and always revalidates it with the server.
 */
export function useMappedQuery<
  TData,
  TVariables extends OperationVariables,
  TValue,
>(
  query: TypedDocumentNode<TData, TVariables>,
  variables: TVariables,
  select: (data: TData) => TValue,
): QueryState<TValue> {
  const result = useQuery<TData, TVariables>(query, {
    variables,
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  });
  const { refetch, networkStatus, loading, error } = result;
  // Keeps what is on screen while a refresh fails, instead of blanking it.
  const data = result.data ?? result.previousData;

  const mapped = useMemo(() => mapSafely(data, select), [data, select]);
  const refresh = useCallback(() => {
    // A failed refetch is already reflected in `error`.
    void refetch().catch(() => undefined);
  }, [refetch]);

  return {
    value: mapped.value,
    loading: loading && data === undefined,
    refreshing: networkStatus === NetworkStatus.refetch,
    error: mapped.error ?? error ?? null,
    refresh,
  };
}
