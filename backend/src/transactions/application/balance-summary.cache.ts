export const BALANCE_SUMMARY_CACHE = Symbol('BALANCE_SUMMARY_CACHE');

export interface BalanceSummaryCache {
  /**
   * Drops the cached balance summary of the account. Never throws: the
   * transaction is already committed, so a cache failure is only logged.
   */
  invalidate(accountId: string): Promise<void>;
}
