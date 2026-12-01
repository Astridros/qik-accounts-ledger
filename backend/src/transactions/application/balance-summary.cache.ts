import { BalanceTotals } from '../domain/balance-totals';

export const BALANCE_SUMMARY_CACHE = Symbol('BALANCE_SUMMARY_CACHE');

/**
 * Cache of an account's balance totals, tagged with the version of the account
 * they were computed for. None of its methods throws: the cache is an
 * optimization, so a failure is only logged and the database stays the source.
 */
export interface BalanceSummaryCache {
  /** Returns the totals only when they were stored for exactly this version. */
  get(accountId: string, version: string): Promise<BalanceTotals | null>;
  set(accountId: string, version: string, totals: BalanceTotals): Promise<void>;
  /** Drops the cached totals of the account after a committed transaction. */
  invalidate(accountId: string): Promise<void>;
}
