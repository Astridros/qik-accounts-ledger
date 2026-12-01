import { TransactionContext } from '../../database/transaction-runner';
import { BalanceTotals } from './balance-totals';
import { TransactionType } from './transaction-type.enum';
import { Transaction } from './transaction.entity';

export const TRANSACTIONS_REPOSITORY = Symbol('TRANSACTIONS_REPOSITORY');

/** Exact place of an entry in the (createdAt, id) order; createdAt keeps the database microseconds. */
export interface TransactionPosition {
  createdAt: string;
  id: string;
}

export interface TransactionPageQuery {
  accountId: string;
  type?: TransactionType;
  /** Inclusive lower bound. */
  from?: Date;
  /** Exclusive upper bound. */
  before?: Date;
  /** Only entries strictly older than this position. */
  after?: TransactionPosition;
  limit: number;
}

export interface TransactionPage {
  /** Newest first, at most `limit` entries. */
  items: Transaction[];
  hasNextPage: boolean;
  /** Position of the last item, or null when the page is empty. */
  endPosition: TransactionPosition | null;
}

export interface TransactionsRepository {
  findByIdempotencyKey(
    context: TransactionContext,
    accountId: string,
    idempotencyKey: string,
  ): Promise<Transaction | null>;
  /** Returns the entry with its generated id and createdAt. */
  insert(
    context: TransactionContext,
    transaction: Transaction,
  ): Promise<Transaction>;
  findPage(query: TransactionPageQuery): Promise<TransactionPage>;
  summarize(accountId: string): Promise<BalanceTotals>;
}
