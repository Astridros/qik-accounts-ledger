import {
  Account,
  ACCOUNT_TYPES,
  AccountType,
  CURRENCIES,
  Currency,
} from '../domain/account';
import { parseAmount } from '../domain/amount';
import { BalanceSummary } from '../domain/balance-summary';
import {
  Transaction,
  TRANSACTION_TYPES,
  TransactionType,
} from '../domain/transaction';
import { User } from '../domain/user';
import {
  AccountDto,
  BalanceSummaryDto,
  TransactionDto,
  UserDto,
} from './api-types';

/** The API broke its contract; hooks show it as an unexpected error. */
export class UnexpectedResponseError extends Error {
  constructor(detail: string) {
    super(`Unexpected API response: ${detail}`);
    this.name = 'UnexpectedResponseError';
  }
}

function oneOf<T extends string>(
  allowed: readonly T[],
  value: string,
  field: string,
): T {
  if (!(allowed as readonly string[]).includes(value)) {
    throw new UnexpectedResponseError(`${field} ${JSON.stringify(value)}`);
  }
  return value as T;
}

function toDate(value: string, field: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new UnexpectedResponseError(`${field} ${JSON.stringify(value)}`);
  }
  return date;
}

function toCount(value: number): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new UnexpectedResponseError(`transactionCount ${value}`);
  }
  return value;
}

export interface Mapped<T> {
  value: T | null;
  error: unknown;
}

/** Maps API data without letting a broken contract crash the render. */
export function mapSafely<TDto, TValue>(
  dto: TDto | undefined,
  map: (dto: TDto) => TValue,
): Mapped<TValue> {
  if (dto === undefined) {
    return { value: null, error: null };
  }
  try {
    return { value: map(dto), error: null };
  } catch (error) {
    return { value: null, error };
  }
}

export function toUser(dto: UserDto): User {
  return { id: dto.id, email: dto.email, fullName: dto.fullName };
}

export function toAccount(dto: AccountDto): Account {
  return {
    id: dto.id,
    accountNumber: dto.accountNumber,
    type: oneOf<AccountType>(ACCOUNT_TYPES, dto.type, 'type'),
    currency: oneOf<Currency>(CURRENCIES, dto.currency, 'currency'),
    balance: parseAmount(dto.balance),
    createdAt: toDate(dto.createdAt, 'createdAt'),
    updatedAt: toDate(dto.updatedAt, 'updatedAt'),
  };
}

export function toTransaction(dto: TransactionDto): Transaction {
  return {
    id: dto.id,
    accountId: dto.accountId,
    type: oneOf<TransactionType>(TRANSACTION_TYPES, dto.type, 'type'),
    amount: parseAmount(dto.amount),
    balanceAfter: parseAmount(dto.balanceAfter),
    description: dto.description,
    createdAt: toDate(dto.createdAt, 'createdAt'),
  };
}

export function toBalanceSummary(dto: BalanceSummaryDto): BalanceSummary {
  return {
    accountId: dto.accountId,
    currency: oneOf<Currency>(CURRENCIES, dto.currency, 'currency'),
    currentBalance: parseAmount(dto.currentBalance),
    totalCredits: parseAmount(dto.totalCredits),
    totalDebits: parseAmount(dto.totalDebits),
    transactionCount: toCount(dto.transactionCount),
  };
}
