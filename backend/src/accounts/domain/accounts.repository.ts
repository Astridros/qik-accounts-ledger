import { TransactionContext } from '../../database/transaction-runner';
import { Account } from './account.entity';

export const ACCOUNTS_REPOSITORY = Symbol('ACCOUNTS_REPOSITORY');

export interface AccountsRepository {
  /**
   * Inserts the account unless its owner already has maxPerUser accounts,
   * atomically with respect to other creations for the same user.
   * Throws AccountLimitReachedError or AccountNumberTakenError.
   */
  insertWithinLimit(account: Account, maxPerUser: number): Promise<Account>;
  findByIdForUser(id: string, userId: string): Promise<Account | null>;
  /** Ordered by creation, oldest first. Bounded by the per-user limit. */
  findAllByUser(userId: string): Promise<Account[]>;
  /**
   * Reads the account of the user and locks its row until the transaction
   * ends. Throws AccountBusyError when the lock is not granted in time.
   */
  lockByIdForUser(
    context: TransactionContext,
    id: string,
    userId: string,
  ): Promise<Account | null>;
  updateBalance(context: TransactionContext, account: Account): Promise<void>;
}
