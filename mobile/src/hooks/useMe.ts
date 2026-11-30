import { useQuery } from '@apollo/client/react';
import { toUser } from '../api/mappers';
import { ME_QUERY } from '../api/operations/me';
import { User } from '../domain/user';

/**
 * The signed-in user, or null until it arrives. cache-first (the default):
 * the profile does not change during a session.
 */
export function useMe(): User | null {
  const { data } = useQuery(ME_QUERY);
  return data ? toUser(data.me) : null;
}
