import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccountsService } from '../../accounts/application/accounts.service';
import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { Money } from '../../common/money/money';
import { EnvironmentVariables } from '../../config/env.validation';
import {
  TRANSACTION_RUNNER,
  TransactionContext,
  type TransactionRunner,
} from '../../database/transaction-runner';
import { IdempotencyKeyConflictError } from '../domain/idempotency-key-conflict.error';
import { parseTransactionAmount } from '../domain/transaction-amount';
import { TransactionType } from '../domain/transaction-type.enum';
import { Transaction, TransactionRequest } from '../domain/transaction.entity';
import {
  TRANSACTIONS_REPOSITORY,
  type TransactionsRepository,
} from '../domain/transactions.repository';
import {
  BALANCE_SUMMARY_CACHE,
  type BalanceSummaryCache,
} from './balance-summary.cache';
import { decodeCursor, encodeCursor } from './transaction-cursor';

function assertValidRange(from?: Date, to?: Date): void {
  if (from && to && from > to) {
    throw new ValidationFailedError([
      { field: 'filter', messages: ['from must not be later than to'] },
    ]);
  }
}

export interface CreateTransactionCommand {
  accountId: string;
  type: TransactionType;
  /** Decimal string as received from the API, e.g. "1500.00". */
  amount: string;
  description?: string | null;
  idempotencyKey: string;
}

export interface ListTransactionsQuery {
  accountId: string;
  type?: TransactionType;
  /** Inclusive. */
  from?: Date;
  /** Inclusive, to the millisecond. */
  to?: Date;
  first: number;
  /** endCursor of the previous page. */
  after?: string;
}

export interface TransactionList {
  items: Transaction[];
  hasNextPage: boolean;
  endCursor: string | null;
}

@Injectable()
export class TransactionsService {
  private readonly logger = new Logger(TransactionsService.name);
  private readonly maxAmount: Money;

  constructor(
    @Inject(TRANSACTION_RUNNER)
    private readonly transactionRunner: TransactionRunner,
    @Inject(TRANSACTIONS_REPOSITORY)
    private readonly transactionsRepository: TransactionsRepository,
    @Inject(BALANCE_SUMMARY_CACHE)
    private readonly balanceSummaryCache: BalanceSummaryCache,
    private readonly accountsService: AccountsService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.maxAmount = Money.parse(
      config.get('MAX_TRANSACTION_AMOUNT', { infer: true }),
    );
  }

  /**
   * Records a credit or debit atomically with the balance update. Retrying
   * with the same idempotency key and data returns the original entry.
   */
  async create(
    userId: string,
    command: CreateTransactionCommand,
  ): Promise<Transaction> {
    const request: TransactionRequest = {
      type: command.type,
      amount: parseTransactionAmount(command.amount, this.maxAmount),
      description: command.description ?? null,
      idempotencyKey: command.idempotencyKey,
    };
    const transaction = await this.transactionRunner.run((context) =>
      this.record(context, userId, command.accountId, request),
    );
    await this.balanceSummaryCache.invalidate(transaction.accountId);
    return transaction;
  }

  /** Movements of an account of the user, newest first, one keyset page at a time. */
  async listForUser(
    userId: string,
    query: ListTransactionsQuery,
  ): Promise<TransactionList> {
    assertValidRange(query.from, query.to);
    const after =
      query.after === undefined ? undefined : decodeCursor(query.after);
    const account = await this.accountsService.getForUser(
      query.accountId,
      userId,
    );
    const page = await this.transactionsRepository.findPage({
      accountId: account.id,
      type: query.type,
      from: query.from,
      // The database keeps microseconds and the API milliseconds, so an
      // inclusive `to` must cover its whole millisecond.
      before: query.to && new Date(query.to.getTime() + 1),
      after,
      limit: query.first,
    });
    return {
      items: page.items,
      hasNextPage: page.hasNextPage,
      endCursor: page.endPosition && encodeCursor(page.endPosition),
    };
  }

  private async record(
    context: TransactionContext,
    userId: string,
    accountId: string,
    request: TransactionRequest,
  ): Promise<Transaction> {
    const account = await this.accountsService.lockForUser(
      context,
      accountId,
      userId,
    );
    // Looked up under the account lock, so a concurrent retry sees the committed original.
    const existing = await this.transactionsRepository.findByIdempotencyKey(
      context,
      account.id,
      request.idempotencyKey,
    );
    if (existing) {
      return this.replay(existing, request);
    }

    const transaction = Transaction.record(account, request);
    const recorded = await this.transactionsRepository.insert(
      context,
      transaction,
    );
    await this.accountsService.updateBalance(context, account);
    return recorded;
  }

  private replay(
    existing: Transaction,
    request: TransactionRequest,
  ): Transaction {
    if (!existing.matches(request)) {
      throw new IdempotencyKeyConflictError();
    }
    this.logger.log({
      message: 'Idempotent replay returned the original transaction',
      accountId: existing.accountId,
      transactionId: existing.id,
    });
    return existing;
  }
}
