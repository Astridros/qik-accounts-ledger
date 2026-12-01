import { useFragment } from '@apollo/client/react';
import { useMemo } from 'react';
import { mapSafely, toAccount } from '../api/mappers';
import { ACCOUNT_FIELDS } from '../api/operations/accounts';
import { Account } from '../domain/account';

/**
 * The account as already cached by the screen that opened this one, kept in
 * sync with the cache. It is not a query: it never asks the server and is not
 * refetched again after a write.
 */
export function useCachedAccount(id: Account['id']): Account | null {
  const { data, complete } = useFragment({
    fragment: ACCOUNT_FIELDS,
    from: { __typename: 'Account', id },
  });
  return useMemo(
    () => (complete ? mapSafely(data, toAccount).value : null),
    [complete, data],
  );
}
