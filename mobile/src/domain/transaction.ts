import { Account } from './account';
import { Amount } from './amount';

export const TRANSACTION_TYPES = ['CREDIT', 'DEBIT'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/** An immutable movement of an account; balanceAfter is the balance it left (balance history). */
export interface Transaction {
  id: string;
  accountId: Account['id'];
  type: TransactionType;
  amount: Amount;
  balanceAfter: Amount;
  description: string | null;
  createdAt: Date;
}
