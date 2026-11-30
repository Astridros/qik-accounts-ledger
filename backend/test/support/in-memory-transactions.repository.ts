import { randomUUID } from 'node:crypto';
import { Money } from '../../src/common/money/money';
import { BalanceTotals } from '../../src/transactions/domain/balance-totals';
import { TransactionType } from '../../src/transactions/domain/transaction-type.enum';
import { Transaction } from '../../src/transactions/domain/transaction.entity';
import {
  TransactionPage,
  TransactionPageQuery,
  TransactionPosition,
  TransactionsRepository,
} from '../../src/transactions/domain/transactions.repository';

function positionOf(transaction: Transaction): TransactionPosition {
  // Same text the database returns: UTC with microseconds.
  return {
    createdAt: transaction.createdAt.toISOString().replace('Z', '000Z'),
    id: transaction.id,
  };
}

function isOlderThan(
  transaction: Transaction,
  position: TransactionPosition,
): boolean {
  const own = positionOf(transaction);
  return own.createdAt === position.createdAt
    ? own.id < position.id
    : own.createdAt < position.createdAt;
}

function newestFirst(a: Transaction, b: Transaction): number {
  return isOlderThan(a, positionOf(b)) ? 1 : -1;
}

/** Mirrors the UNIQUE (account, idempotency key) and the keyset order so services can be tested without PostgreSQL. */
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

  findPage(query: TransactionPageQuery): Promise<TransactionPage> {
    const { accountId, type, from, before, after, limit } = query;
    const matching = this.allOf(accountId)
      .filter((t) => !type || t.type === type)
      .filter((t) => !from || t.createdAt >= from)
      .filter((t) => !before || t.createdAt < before)
      .filter((t) => !after || isOlderThan(t, after))
      .sort(newestFirst);
    const items = matching.slice(0, limit);
    const last = items.at(-1);
    return Promise.resolve({
      items,
      hasNextPage: matching.length > limit,
      endPosition: last ? positionOf(last) : null,
    });
  }

  summarize(accountId: string): Promise<BalanceTotals> {
    const all = this.allOf(accountId);
    const total = (type: TransactionType): Money =>
      all
        .filter((t) => t.type === type)
        .reduce((sum, t) => sum.add(Money.fromCents(t.amount)), Money.ZERO);
    return Promise.resolve({
      totalCredits: total(TransactionType.CREDIT),
      totalDebits: total(TransactionType.DEBIT),
      transactionCount: all.length,
    });
  }

  allOf(accountId: string): Transaction[] {
    return this.transactions.filter((t) => t.accountId === accountId);
  }
}
