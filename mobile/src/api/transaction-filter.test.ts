import { transactionPage } from '../../test/accounts';
import { createAppCache } from './apollo-cache';
import { TRANSACTIONS_QUERY } from './operations/transactions';
import {
  buildTransactionFilter,
  hasFilters,
  NO_FILTERS,
} from './transaction-filter';

const ACCOUNT_ID = '0b4f2c6e-1d2a-4e8b-9c3d-5a6b7c8d9e01';

describe('buildTransactionFilter', () => {
  it('sends no filter at all when nothing is filtered', () => {
    expect(buildTransactionFilter(NO_FILTERS)).toBeUndefined();
    expect(hasFilters(NO_FILTERS)).toBe(false);
  });

  it('keeps only the fields the user picked', () => {
    expect(buildTransactionFilter({ ...NO_FILTERS, type: 'DEBIT' })).toEqual({
      type: 'DEBIT',
    });

    const dates = buildTransactionFilter({
      ...NO_FILTERS,
      from: new Date(2026, 10, 1),
      to: new Date(2026, 10, 30),
    });
    expect(Object.keys(dates ?? {})).toEqual(['from', 'to']);
    expect(dates?.from).toMatch(/^2026-11-01T00:00:00\.000[+-]\d{2}:\d{2}$/);
    expect(dates?.to).toMatch(/^2026-11-30T23:59:59\.999[+-]\d{2}:\d{2}$/);
  });

  it('never sends a null field', () => {
    const filter = buildTransactionFilter({ ...NO_FILTERS, type: 'CREDIT' });

    expect(Object.values(filter ?? {})).not.toContain(null);
  });

  it('returns to the very same cached list after removing the last filter', () => {
    const cache = createAppCache();
    const unfiltered = { accountId: ACCOUNT_ID, first: 20 };
    cache.writeQuery({
      query: TRANSACTIONS_QUERY,
      variables: unfiltered,
      data: { transactions: transactionPage([]) },
    });

    const removed = buildTransactionFilter({ ...NO_FILTERS, type: null });
    const variables = removed ? { ...unfiltered, filter: removed } : unfiltered;

    expect(
      cache.readQuery({ query: TRANSACTIONS_QUERY, variables }),
    ).not.toBeNull();
  });
});
