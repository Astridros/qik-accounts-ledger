import { Amount } from './amount';

export const ACCOUNT_TYPES = ['SAVINGS', 'CHECKING'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const CURRENCIES = ['DOP', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** A bank account of the signed-in user; every amount on it is in its currency. */
export interface Account {
  id: string;
  accountNumber: string;
  type: AccountType;
  currency: Currency;
  balance: Amount;
  createdAt: Date;
  updatedAt: Date;
}
