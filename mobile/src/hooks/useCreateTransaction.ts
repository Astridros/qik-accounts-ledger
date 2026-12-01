import { useApolloClient, useMutation } from '@apollo/client/react';
import { randomUUID } from 'expo-crypto';
import { useCallback, useRef, useState } from 'react';
import { CREATE_TRANSACTION_MUTATION } from '../api/operations/transactions';
import { Account } from '../domain/account';
import { Amount } from '../domain/amount';
import { TransactionType } from '../domain/transaction';

export interface NewTransactionInput {
  type: TransactionType;
  /** Already normalized to two decimals. */
  amount: Amount;
  /** Trimmed; null when empty. */
  description: string | null;
}

export interface CreateTransactionState {
  /** Resolves true when the transaction was recorded; failures land in `error`. */
  submit: (input: NewTransactionInput) => Promise<boolean>;
  loading: boolean;
  error: unknown;
}

interface Attempt {
  input: NewTransactionInput;
  idempotencyKey: string;
}

function sameInput(a: NewTransactionInput, b: NewTransactionInput): boolean {
  return (
    a.type === b.type &&
    a.amount === b.amount &&
    a.description === b.description
  );
}

// What a new transaction changes on screen. Refetched from the server instead
// of computed here: an idempotent retry returns the original transaction (adding
// it again would double the totals) and other devices may move the account too.
const AFFECTED_QUERIES = ['Account', 'BalanceSummary', 'Transactions'];

export function useCreateTransaction(
  accountId: Account['id'],
): CreateTransactionState {
  const client = useApolloClient();
  const [mutate] = useMutation(CREATE_TRANSACTION_MUTATION);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // The key belongs to one attempt: kept while the user retries the same data
  // (the first request may have reached the server), renewed after a success
  // or when any field changes.
  const attempt = useRef<Attempt | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);

  const record = useCallback(
    async (input: NewTransactionInput): Promise<boolean> => {
      if (!attempt.current || !sameInput(attempt.current.input, input)) {
        attempt.current = { input, idempotencyKey: randomUUID() };
      }
      const { idempotencyKey } = attempt.current;
      setLoading(true);
      setError(null);
      try {
        await mutate({
          variables: {
            input: {
              accountId,
              type: input.type,
              amount: input.amount,
              ...(input.description ? { description: input.description } : {}),
              idempotencyKey,
            },
          },
        });
      } catch (caught) {
        setError(caught);
        setLoading(false);
        return false;
      }
      attempt.current = null;
      // Recorded already: a failed refresh is the screens' to show, not this form's.
      await client
        .refetchQueries({ include: AFFECTED_QUERIES })
        .catch(() => undefined);
      setLoading(false);
      return true;
    },
    [accountId, client, mutate],
  );

  // A second tap before the button disables joins the request in flight.
  const submit = useCallback(
    (input: NewTransactionInput) => {
      inFlight.current ??= record(input).finally(() => {
        inFlight.current = null;
      });
      return inFlight.current;
    },
    [record],
  );

  return { submit, loading, error };
}
