import { TransactionContext } from '../../database/transaction-runner';
import { Transaction } from './transaction.entity';

export const TRANSACTIONS_REPOSITORY = Symbol('TRANSACTIONS_REPOSITORY');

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
}
