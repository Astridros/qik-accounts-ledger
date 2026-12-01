import { act, renderHook, waitFor } from '@testing-library/react-native';
import { transactionDto, transactionPage } from '../../test/accounts';
import { apolloWrapper, held, Mocks } from '../../test/apollo';
import { TRANSACTIONS_QUERY } from '../api/operations/transactions';
import { NO_FILTERS, TransactionFilters } from '../api/transaction-filter';
import { useTransactions } from './useTransactions';

const ACCOUNT_ID = transactionDto().accountId;
const tx = (id: string, balanceAfter = '10.00') =>
  transactionDto({ id, amount: '10.00', balanceAfter });

const page = (
  items: ReturnType<typeof tx>[],
  endCursor: string | null,
  extra: object = {},
) => ({
  request: {
    query: TRANSACTIONS_QUERY,
    variables: { accountId: ACCOUNT_ID, first: 20, ...extra },
  },
  result: { data: { transactions: transactionPage(items, endCursor) } },
});

const renderTransactions = (mocks: Mocks, filters = NO_FILTERS) =>
  renderHook(
    (props: { filters: TransactionFilters }) =>
      useTransactions(ACCOUNT_ID, props.filters),
    { wrapper: apolloWrapper(mocks), initialProps: { filters } },
  );

const ids = (value: { id: string }[] | null) => value?.map((t) => t.id);

describe('useTransactions', () => {
  it('loads the first page, mapped to the domain', async () => {
    const first = held(page([tx('t2', '20.00'), tx('t1')], null));
    const { result } = await renderTransactions([first]);

    expect(result.current.loading).toBe(true);
    first.release();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.transactions?.[0]).toMatchObject({
      id: 't2',
      balanceAfter: '20.00',
      createdAt: new Date('2026-11-30T23:45:00.000Z'),
    });
    expect(result.current.hasMore).toBe(false);
  });

  it('returns an empty list for an account without movements', async () => {
    const { result } = await renderTransactions([page([], null)]);

    await waitFor(() => expect(result.current.transactions).toEqual([]));
  });

  it('loads the next page after the cursor, without repeating any', async () => {
    const { result } = await renderTransactions([
      page([tx('t3'), tx('t2')], 'c2'),
      page([tx('t2'), tx('t1')], null, { after: 'c2' }),
    ]);
    await waitFor(() => expect(result.current.hasMore).toBe(true));

    await act(async () => result.current.loadMore());

    await waitFor(() =>
      expect(ids(result.current.transactions)).toEqual(['t3', 't2', 't1']),
    );
    expect(result.current.hasMore).toBe(false);
  });

  it('asks for one page at a time even if the end is reached twice', async () => {
    const next = held(page([tx('t1')], null, { after: 'c1' }));
    const { result } = await renderTransactions([page([tx('t2')], 'c1'), next]);
    await waitFor(() => expect(result.current.hasMore).toBe(true));

    await act(async () => {
      result.current.loadMore();
      result.current.loadMore();
    });
    next.release();

    await waitFor(() =>
      expect(ids(result.current.transactions)).toEqual(['t2', 't1']),
    );
  });

  it('keeps the loaded pages when the next one fails', async () => {
    const { result } = await renderTransactions([
      page([tx('t2')], 'c1'),
      {
        request: {
          query: TRANSACTIONS_QUERY,
          variables: { accountId: ACCOUNT_ID, first: 20, after: 'c1' },
        },
        error: new TypeError('offline'),
      },
    ]);
    await waitFor(() => expect(result.current.hasMore).toBe(true));

    await act(async () => result.current.loadMore());

    await waitFor(() => expect(result.current.loadMoreError).not.toBeNull());
    expect(ids(result.current.transactions)).toEqual(['t2']);
  });

  it('starts over at the first page of a new filter', async () => {
    const { result, rerender } = await renderTransactions([
      page([tx('t2'), tx('t1')], null),
      page([tx('t1')], null, { filter: { type: 'CREDIT' } }),
    ]);
    await waitFor(() => expect(result.current.transactions).toHaveLength(2));

    await rerender({ filters: { ...NO_FILTERS, type: 'CREDIT' } });

    await waitFor(() =>
      expect(ids(result.current.transactions)).toEqual(['t1']),
    );
  });
});
