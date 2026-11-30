import { Money } from '../../common/money/money';

/** Lifetime totals of an account's ledger. */
export interface BalanceTotals {
  totalCredits: Money;
  totalDebits: Money;
  transactionCount: number;
}

/** The balance the totals leave: by the ledger invariant it equals accounts.balance. */
export function balanceOf(totals: BalanceTotals): Money {
  return totals.totalCredits.subtract(totals.totalDebits);
}
