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
}
