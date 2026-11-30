import { useQuery } from '@apollo/client/react';
import { toUser } from '../api/mappers';
import { ME_QUERY } from '../api/operations/me';
import { User } from '../domain/user';

export interface MeState {
  user: User | null;
  loading: boolean;
  error: unknown;
  refetch: () => void;
}

export function useMe(): MeState {
  const { data, loading, error, refetch } = useQuery(ME_QUERY, {
    notifyOnNetworkStatusChange: true,
  });
  return {
    user: data ? toUser(data.me) : null,
    loading,
    error,
    // A failed refetch is already reflected in `error`.
    refetch: () => void refetch().catch(() => undefined),
  };
}
