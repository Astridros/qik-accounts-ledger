import { randomUUID } from 'node:crypto';
import { AccountLimitReachedError } from '../../src/accounts/domain/account-limit-reached.error';
import { AccountNumberTakenError } from '../../src/accounts/domain/account-number-taken.error';
import { Account } from '../../src/accounts/domain/account.entity';
import { AccountsRepository } from '../../src/accounts/domain/accounts.repository';

/** Mirrors the UNIQUE account number and the per-user limit so services can be tested without PostgreSQL. */
export class InMemoryAccountsRepository implements AccountsRepository {
  private readonly accounts: Account[] = [];
  private clock = Date.parse('2026-01-01T00:00:00Z');

  insertWithinLimit(account: Account, maxPerUser: number): Promise<Account> {
    const owned = this.accounts.filter((a) => a.userId === account.userId);
    if (owned.length >= maxPerUser) {
      return Promise.reject(new AccountLimitReachedError(maxPerUser));
    }
    if (this.accounts.some((a) => a.accountNumber === account.accountNumber)) {
      return Promise.reject(new AccountNumberTakenError());
    }
    this.clock += 1000;
    const createdAt = new Date(this.clock);
    const stored = Object.assign(new Account(), account, {
      id: randomUUID(),
      createdAt,
      updatedAt: createdAt,
    });
    this.accounts.push(stored);
    return Promise.resolve(stored);
  }

  findByIdForUser(id: string, userId: string): Promise<Account | null> {
    const account = this.accounts.find(
      (a) => a.id === id && a.userId === userId,
    );
    return Promise.resolve(account ?? null);
  }

  findAllByUser(userId: string): Promise<Account[]> {
    return Promise.resolve(this.accounts.filter((a) => a.userId === userId));
  }

  /** Returns a copy, like a fresh row read: changes only persist through updateBalance. */
  async lockByIdForUser(
    _context: unknown,
    id: string,
    userId: string,
  ): Promise<Account | null> {
    const account = await this.findByIdForUser(id, userId);
    return account ? Object.assign(new Account(), account) : null;
  }

  /** Advances updatedAt like the real repository: always forward, at least 1 ms. */
  updateBalance(_context: unknown, account: Account): Promise<void> {
    const stored = this.accounts.find((a) => a.id === account.id);
    if (stored) {
      stored.balance = account.balance;
      stored.updatedAt = new Date(
        Math.max(Date.now(), stored.updatedAt.getTime() + 1),
      );
    }
    return Promise.resolve();
  }
}
