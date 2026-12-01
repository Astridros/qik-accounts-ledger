import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  accountDto,
  summaryDto,
  transactionDto,
  transactionPage,
} from '../../test/accounts';
import { apolloWrapper, held, Mocks } from '../../test/apollo';
import { BalanceSummaryDto } from '../api/api-types';
import { ApiError } from '../api/errors';
import {
  ACCOUNT_QUERY,
  BALANCE_SUMMARY_QUERY,
} from '../api/operations/accounts';
import {
  CREATE_TRANSACTION_MUTATION,
  CreateTransactionVariables,
  TRANSACTIONS_QUERY,
} from '../api/operations/transactions';
import { NO_FILTERS } from '../api/transaction-filter';
import { parseAmount } from '../domain/amount';
import { useAccount } from './useAccount';
import { useBalanceSummary } from './useBalanceSummary';
import {
  NewTransactionInput,
  useCreateTransaction,
} from './useCreateTransaction';
import { useTransactions } from './useTransactions';

const ACCOUNT_ID = summaryDto().accountId;
const CREDIT: NewTransactionInput = {
  type: 'CREDIT',
  amount: parseAmount('1000.00'),
  description: 'Depósito',
};

/** Every request to createTransaction, in order, with the key it carried. */
let sent: CreateTransactionVariables['input'][];

const createAnswer = (outcome: object) => ({
  request: {
    query: CREATE_TRANSACTION_MUTATION,
    variables: (variables: CreateTransactionVariables) => {
      sent.push(variables.input);
      return true;
    },
  },
  ...outcome,
});
const recorded = { result: { data: { createTransaction: transactionDto() } } };
const offline = { error: new ApiError('NETWORK_ERROR') };
const insufficient = {
  result: {
    errors: [
      {
        message: 'Insufficient funds',
        extensions: { code: 'INSUFFICIENT_FUNDS' },
      },
    ],
  },
};

const summaryAnswer = (
  balanceSummary: BalanceSummaryDto,
  maxUsageCount = Number.POSITIVE_INFINITY,
) => ({
  request: {
    query: BALANCE_SUMMARY_QUERY,
    variables: { accountId: ACCOUNT_ID },
  },
  result: { data: { balanceSummary } },
  maxUsageCount,
});

/**
 * The queries of the account detail, which is always mounted under the new
 * transaction form; every success refreshes them, so they answer each request.
 */
const detailAnswers = (summaries: Mocks = [summaryAnswer(summaryDto())]) => [
  {
    request: { query: ACCOUNT_QUERY, variables: { id: ACCOUNT_ID } },
    result: { data: { account: accountDto() } },
    maxUsageCount: Number.POSITIVE_INFINITY,
  },
  {
    request: {
      query: TRANSACTIONS_QUERY,
      variables: { accountId: ACCOUNT_ID, first: 20 },
    },
    result: { data: { transactions: transactionPage([]) } },
    maxUsageCount: Number.POSITIVE_INFINITY,
  },
  ...summaries,
];

/** The hook as the app uses it: over the loaded account detail. */
async function renderCreate(mocks: Mocks, detail = detailAnswers()) {
  const rendered = await renderHook(
    () => ({
      account: useAccount(ACCOUNT_ID),
      summary: useBalanceSummary(ACCOUNT_ID),
      movements: useTransactions(ACCOUNT_ID, NO_FILTERS),
      create: useCreateTransaction(ACCOUNT_ID),
    }),
    { wrapper: apolloWrapper([...mocks, ...detail]) },
  );
  await waitFor(() => {
    const { account, summary, movements } = rendered.result.current;
    expect(account.value).not.toBeNull();
    expect(summary.value).not.toBeNull();
    expect(movements.transactions).not.toBeNull();
  });
  return rendered;
}

// The variables matcher can run more than once per request; keys in send order.
const keys = () => [...new Set(sent.map((input) => input.idempotencyKey))];

describe('useCreateTransaction', () => {
  beforeEach(() => {
    sent = [];
  });

  it('sends the normalized input with an idempotency key', async () => {
    const { result } = await renderCreate([createAnswer(recorded)]);

    let ok = false;
    await act(async () => {
      ok = await result.current.create.submit(CREDIT);
    });

    expect(ok).toBe(true);
    expect(sent[0]).toEqual({
      accountId: ACCOUNT_ID,
      type: 'CREDIT',
      amount: '1000.00',
      description: 'Depósito',
      idempotencyKey: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      ) as string,
    });
  });

  it('leaves out an empty description', async () => {
    const { result } = await renderCreate([createAnswer(recorded)]);

    await act(() =>
      result.current.create.submit({ ...CREDIT, description: null }),
    );

    expect(sent[0]).not.toHaveProperty('description');
  });

  it('retries with the same key after a network error', async () => {
    const { result } = await renderCreate([
      createAnswer(offline),
      createAnswer(recorded),
    ]);

    let ok = true;
    await act(async () => {
      ok = await result.current.create.submit(CREDIT);
    });
    expect(ok).toBe(false);
    expect(result.current.create.error).toMatchObject({
      code: 'NETWORK_ERROR',
    });

    await act(async () => {
      ok = await result.current.create.submit(CREDIT);
    });

    expect(ok).toBe(true);
    expect(keys()).toHaveLength(1);
    expect(result.current.create.error).toBeNull();
  });

  it('uses a new key for the next transaction after a success', async () => {
    const { result } = await renderCreate([
      createAnswer(recorded),
      createAnswer(recorded),
    ]);

    await act(() => result.current.create.submit(CREDIT));
    await act(() => result.current.create.submit(CREDIT));

    expect(keys()).toHaveLength(2);
  });

  it('uses a new key when the data changes after a failure', async () => {
    const { result } = await renderCreate([
      createAnswer(insufficient),
      createAnswer(recorded),
    ]);

    await act(() => result.current.create.submit({ ...CREDIT, type: 'DEBIT' }));
    expect(result.current.create.error).not.toBeNull();

    await act(() =>
      result.current.create.submit({
        ...CREDIT,
        type: 'DEBIT',
        amount: parseAmount('10.00'),
      }),
    );

    expect(keys()).toHaveLength(2);
  });

  it('joins a second tap to the request in flight', async () => {
    const answer = held(createAnswer(recorded));
    const { result } = await renderCreate([answer]);

    let outcomes: boolean[] = [];
    await act(async () => {
      const both = Promise.all([
        result.current.create.submit(CREDIT),
        result.current.create.submit(CREDIT),
      ]);
      answer.release();
      outcomes = await both;
    });

    expect(outcomes).toEqual([true, true]);
    expect(keys()).toHaveLength(1);
  });

  it('refreshes what the transaction changed on screen before resolving', async () => {
    const { result } = await renderCreate(
      [createAnswer(recorded)],
      detailAnswers([
        summaryAnswer(summaryDto(), 1),
        summaryAnswer(
          summaryDto({
            currentBalance: '1000.00',
            totalCredits: '1000.00',
            transactionCount: 1,
          }),
        ),
      ]),
    );
    expect(result.current.summary.value?.transactionCount).toBe(0);

    await act(() => result.current.create.submit(CREDIT));

    expect(result.current.summary.value).toMatchObject({
      currentBalance: '1000.00',
      transactionCount: 1,
    });
    expect(result.current.create.loading).toBe(false);
  });
});
