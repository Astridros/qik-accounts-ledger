import { Account, Currency } from './account';
import { Amount } from './amount';

/** Lifetime totals of one account; currentBalance = totalCredits - totalDebits. */
export interface BalanceSummary {
  accountId: Account['id'];
  currency: Currency;
  currentBalance: Amount;
  totalCredits: Amount;
  totalDebits: Amount;
  transactionCount: number;
}
