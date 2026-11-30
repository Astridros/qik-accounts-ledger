import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { UnauthenticatedError } from '../../common/errors/unauthenticated.error';
import {
  isForeignKeyViolation,
  isLockTimeout,
  isUniqueViolation,
} from '../../database/postgres-errors';
import { TransactionContext } from '../../database/transaction-runner';
import { entityManagerOf } from '../../database/typeorm-transaction-runner';
import { AccountBusyError } from '../domain/account-busy.error';
import { AccountLimitReachedError } from '../domain/account-limit-reached.error';
import { AccountNumberTakenError } from '../domain/account-number-taken.error';
import {
  Account,
  ACCOUNT_NUMBER_UNIQUE_CONSTRAINT,
  ACCOUNT_USER_FOREIGN_KEY,
} from '../domain/account.entity';
import { AccountsRepository } from '../domain/accounts.repository';

// First key of the two-key advisory lock: identifies "account creation" so it
// never collides with advisory locks taken for other purposes.
const ACCOUNT_CREATION_LOCK_NAMESPACE = 1001;

@Injectable()
export class TypeOrmAccountsRepository implements AccountsRepository {
  constructor(
    @InjectRepository(Account)
    private readonly repository: Repository<Account>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async insertWithinLimit(
    account: Account,
    maxPerUser: number,
  ): Promise<Account> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        await this.lockAccountCreation(manager, account.userId);
        const owned = await manager.countBy(Account, {
          userId: account.userId,
        });
        if (owned >= maxPerUser) {
          throw new AccountLimitReachedError(maxPerUser);
        }
        return manager.save(account);
      });
    } catch (error) {
      throw this.translateInsertError(error);
    }
  }

  findByIdForUser(id: string, userId: string): Promise<Account | null> {
    return this.repository.findOneBy({ id, userId });
  }

  findAllByUser(userId: string): Promise<Account[]> {
    return this.repository.find({
      where: { userId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  async lockByIdForUser(
    context: TransactionContext,
    id: string,
    userId: string,
  ): Promise<Account | null> {
    try {
      // The owner filter runs before the lock, so another user's row is never locked.
      return await entityManagerOf(context).findOne(Account, {
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
    } catch (error) {
      throw isLockTimeout(error) ? new AccountBusyError() : error;
    }
  }

  async updateBalance(
    context: TransactionContext,
    account: Account,
  ): Promise<void> {
    await entityManagerOf(context).update(
      Account,
      { id: account.id },
      { balance: account.balance },
    );
  }

  /**
   * Serializes concurrent creations of the same user so the count and the
   * insert cannot interleave. Released automatically at commit or rollback,
   * without touching the users table, which belongs to another module.
   */
  private async lockAccountCreation(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [
      ACCOUNT_CREATION_LOCK_NAMESPACE,
      userId,
    ]);
  }

  private translateInsertError(error: unknown): unknown {
    if (isUniqueViolation(error, ACCOUNT_NUMBER_UNIQUE_CONSTRAINT)) {
      return new AccountNumberTakenError();
    }
    // A valid token whose user no longer exists, handled like the me query.
    if (isForeignKeyViolation(error, ACCOUNT_USER_FOREIGN_KEY)) {
      return new UnauthenticatedError();
    }
    // The per-user advisory lock waited past lock_timeout behind another creation.
    if (isLockTimeout(error)) {
      return new AccountBusyError();
    }
    return error;
  }
}
