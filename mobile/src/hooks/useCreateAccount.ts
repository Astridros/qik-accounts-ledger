import { Reference } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import { useCallback } from 'react';
import { CREATE_ACCOUNT_MUTATION } from '../api/operations/accounts';
import { AccountType, Currency } from '../domain/account';

export interface CreateAccountInput {
  type: AccountType;
  currency: Currency;
}

export interface CreateAccountState {
  /** Resolves true when the account was created; failures land in `error`. */
  create: (input: CreateAccountInput) => Promise<boolean>;
  loading: boolean;
  error: unknown;
}

export function useCreateAccount(): CreateAccountState {
  const [mutate, { loading, error }] = useMutation(CREATE_ACCOUNT_MUTATION, {
    // Appends the new account to the cached list (oldest first) instead of
    // refetching every account; the account itself is already normalized.
    update(cache, { data }) {
      const created = data?.createAccount;
      if (!created) return;
      cache.modify({
        fields: {
          accounts(
            existing: readonly Reference[] = [],
            { readField, toReference },
          ) {
            if (existing.some((ref) => readField('id', ref) === created.id)) {
              return existing;
            }
            const ref = toReference({ __typename: 'Account', id: created.id });
            return ref ? [...existing, ref] : existing;
          },
        },
      });
    },
  });

  const create = useCallback(
    async (input: CreateAccountInput) => {
      try {
        await mutate({ variables: { input } });
        return true;
      } catch {
        return false;
      }
    },
    [mutate],
  );

  return { create, loading, error: error ?? null };
}
