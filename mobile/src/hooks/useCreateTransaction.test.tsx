import { act, renderHook, waitFor } from '@testing-library/react-native';
import { summaryDto, transactionDto } from '../../test/accounts';
import { apolloWrapper, Mocks } from '../../test/apollo';
import { ApiError } from '../api/errors';
import { BALANCE_SUMMARY_QUERY } from '../api/operations/accounts';
import {
  CREATE_TRANSACTION_MUTATION,
  CreateTransactionVariables,
} from '../api/operations/transactions';
import { parseAmount } from '../domain/amount';
import { useBalanceSummary } from './useBalanceSummary';
import {
  NewTransactionInput,
  useCreateTransaction,
} from './useCreateTransaction';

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

const renderCreate = (mocks: Mocks) =>
  renderHook(() => useCreateTransaction(ACCOUNT_ID), {
    wrapper: apolloWrapper(mocks),
  });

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
      ok = await result.current.submit(CREDIT);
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

    await act(() => result.current.submit({ ...CREDIT, description: null }));

    expect(sent[0]).not.toHaveProperty('description');
  });

  it('retries with the same key after a network error', async () => {
    const { result } = await renderCreate([
      createAnswer(offline),
      createAnswer(recorded),
    ]);

    let ok = true;
    await act(async () => {
      ok = await result.current.submit(CREDIT);
    });
    expect(ok).toBe(false);
    expect(result.current.error).toMatchObject({ code: 'NETWORK_ERROR' });

    await act(async () => {
      ok = await result.current.submit(CREDIT);
    });

    expect(ok).toBe(true);
    expect(keys()).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it('uses a new key for the next transaction after a success', async () => {
    const { result } = await renderCreate([
      createAnswer(recorded),
      createAnswer(recorded),
    ]);

    await act(() => result.current.submit(CREDIT));
    await act(() => result.current.submit(CREDIT));

    expect(keys()).toHaveLength(2);
  });

  it('uses a new key when the data changes after a failure', async () => {
    const { result } = await renderCreate([
      createAnswer(insufficient),
      createAnswer(recorded),
    ]);

    await act(() => result.current.submit({ ...CREDIT, type: 'DEBIT' }));
    expect(result.current.error).not.toBeNull();

    await act(() =>
      result.current.submit({
        ...CREDIT,
        type: 'DEBIT',
        amount: parseAmount('10.00'),
      }),
    );

    expect(keys()).toHaveLength(2);
  });

  it('joins a second tap to the request in flight', async () => {
    const { result } = await renderCreate([
      { ...createAnswer(recorded), delay: 20 },
    ]);

    let outcomes: boolean[] = [];
    await act(async () => {
      outcomes = await Promise.all([
        result.current.submit(CREDIT),
        result.current.submit(CREDIT),
      ]);
    });

    expect(outcomes).toEqual([true, true]);
    expect(keys()).toHaveLength(1);
  });

  it('refreshes what the transaction changed on screen before resolving', async () => {
    const summaryRequest = {
      query: BALANCE_SUMMARY_QUERY,
      variables: { accountId: ACCOUNT_ID },
    };
    const { result } = await renderHook(
      () => ({
        summary: useBalanceSummary(ACCOUNT_ID),
        create: useCreateTransaction(ACCOUNT_ID),
      }),
      {
        wrapper: apolloWrapper([
          {
            request: summaryRequest,
            result: { data: { balanceSummary: summaryDto() } },
          },
          createAnswer(recorded),
          {
            request: summaryRequest,
            result: {
              data: {
                balanceSummary: summaryDto({
                  currentBalance: '1000.00',
                  totalCredits: '1000.00',
                  transactionCount: 1,
                }),
              },
            },
          },
        ]),
      },
    );
    await waitFor(() =>
      expect(result.current.summary.value?.transactionCount).toBe(0),
    );

    await act(() => result.current.create.submit(CREDIT));

    expect(result.current.summary.value).toMatchObject({
      currentBalance: '1000.00',
      transactionCount: 1,
    });
    expect(result.current.create.loading).toBe(false);
  });
});
