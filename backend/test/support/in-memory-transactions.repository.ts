import { randomUUID } from 'node:crypto';
import { Transaction } from '../../src/transactions/domain/transaction.entity';
import { TransactionsRepository } from '../../src/transactions/domain/transactions.repository';

/** Mirrors the UNIQUE (account, idempotency key) so services can be tested without PostgreSQL. */
export class InMemoryTransactionsRepository implements TransactionsRepository {
  private readonly transactions: Transaction[] = [];
  private clock = Date.parse('2026-01-01T00:00:00Z');

  findByIdempotencyKey(
    _context: unknown,
    accountId: string,
    idempotencyKey: string,
  ): Promise<Transaction | null> {
    const found = this.transactions.find(
      (t) => t.accountId === accountId && t.idempotencyKey === idempotencyKey,
    );
    return Promise.resolve(found ?? null);
  }

  async insert(
    context: unknown,
    transaction: Transaction,
  ): Promise<Transaction> {
    if (
      await this.findByIdempotencyKey(
        context,
        transaction.accountId,
        transaction.idempotencyKey,
      )
    ) {
      throw new Error('Duplicate idempotency key');
    }
    this.clock += 1000;
    const stored = Object.assign(new Transaction(), transaction, {
      id: randomUUID(),
      createdAt: new Date(this.clock),
    });
    this.transactions.push(stored);
    return stored;
  }

  allOf(accountId: string): Transaction[] {
    return this.transactions.filter((t) => t.accountId === accountId);
  }
}
