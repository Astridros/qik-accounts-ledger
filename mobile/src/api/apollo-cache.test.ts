import { accountDto, summaryDto } from '../../test/accounts';
import { createAppCache } from './apollo-cache';
import {
  ACCOUNT_QUERY,
  ACCOUNTS_QUERY,
  BALANCE_SUMMARY_QUERY,
} from './operations/accounts';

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
});
