import {
  accountDto,
  summaryDto,
  transactionDto,
  transactionPage,
} from '../../test/accounts';
import { createAppCache } from './apollo-cache';
import {
  ACCOUNT_QUERY,
  ACCOUNTS_QUERY,
  BALANCE_SUMMARY_QUERY,
} from './operations/accounts';
import { TRANSACTIONS_QUERY } from './operations/transactions';

describe('createAppCache', () => {
  it('serves the detail of a listed account from the cache', () => {
    const cache = createAppCache();
    const listed = accountDto({ balance: '75.00' });
    cache.writeQuery({ query: ACCOUNTS_QUERY, data: { accounts: [listed] } });

    const detail = cache.readQuery({
      query: ACCOUNT_QUERY,
      variables: { id: listed.id },
    });

    expect(detail?.account).toEqual(listed);
  });

  it('has no detail for an account it never saw', () => {
    const cache = createAppCache();

    expect(
      cache.readQuery({ query: ACCOUNT_QUERY, variables: { id: 'unknown' } }),
    ).toBeNull();
  });

  it('keeps one summary per account, updated in place', () => {
    const cache = createAppCache();
    const variables = { accountId: summaryDto().accountId };
    cache.writeQuery({
      query: BALANCE_SUMMARY_QUERY,
      variables,
      data: { balanceSummary: summaryDto({ transactionCount: 1 }) },
    });

    cache.writeQuery({
      query: BALANCE_SUMMARY_QUERY,
      variables,
      data: { balanceSummary: summaryDto({ transactionCount: 2 }) },
    });

    expect(cache.extract()).toHaveProperty(
      `BalanceSummary:{"accountId":"${variables.accountId}"}`,
      expect.objectContaining({ transactionCount: 2 }),
    );
  });

  describe('transaction pages', () => {
    const variables = { accountId: accountDto().id, first: 20 };
    const tx = (id: string) => transactionDto({ id });
    const ids = (cache: ReturnType<typeof createAppCache>) =>
      cache
        .readQuery({ query: TRANSACTIONS_QUERY, variables })
        ?.transactions.items.map((item) => item.id);

    it('appends a page read after a cursor, without repeating an id', () => {
      const cache = createAppCache();
      cache.writeQuery({
        query: TRANSACTIONS_QUERY,
        variables,
        data: { transactions: transactionPage([tx('t3'), tx('t2')], 'c2') },
      });

      cache.writeQuery({
        query: TRANSACTIONS_QUERY,
        variables: { ...variables, after: 'c2' },
        data: { transactions: transactionPage([tx('t2'), tx('t1')]) },
      });

      expect(ids(cache)).toEqual(['t3', 't2', 't1']);
      expect(
        cache.readQuery({ query: TRANSACTIONS_QUERY, variables })?.transactions
          .pageInfo.hasNextPage,
      ).toBe(false);
    });

    it('replaces the list with a first page (refresh or refetch)', () => {
      const cache = createAppCache();
      cache.writeQuery({
        query: TRANSACTIONS_QUERY,
        variables,
        data: { transactions: transactionPage([tx('t2'), tx('t1')]) },
      });

      cache.writeQuery({
        query: TRANSACTIONS_QUERY,
        variables,
        data: { transactions: transactionPage([tx('t3'), tx('t2')]) },
      });

      expect(ids(cache)).toEqual(['t3', 't2']);
    });

    it('keeps one list per filter', () => {
      const cache = createAppCache();
      cache.writeQuery({
        query: TRANSACTIONS_QUERY,
        variables,
        data: { transactions: transactionPage([tx('t1')]) },
      });
      cache.writeQuery({
        query: TRANSACTIONS_QUERY,
        variables: { ...variables, filter: { type: 'DEBIT' } },
        data: { transactions: transactionPage([]) },
      });

      expect(ids(cache)).toEqual(['t1']);
    });
  });
});
