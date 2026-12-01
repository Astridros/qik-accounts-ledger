import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { InMemoryAccountsRepository } from '../../../test/support/in-memory-accounts.repository';
import { InMemoryRedis } from '../../../test/support/in-memory-redis';
import { InMemoryTransactionRunner } from '../../../test/support/in-memory-transaction-runner';
import { InMemoryTransactionsRepository } from '../../../test/support/in-memory-transactions.repository';
import { AccountsService } from '../../accounts/application/accounts.service';
import { AccountNotFoundError } from '../../accounts/domain/account-not-found.error';
import { AccountType } from '../../accounts/domain/account-type.enum';
import { Currency } from '../../accounts/domain/currency.enum';
import { Money } from '../../common/money/money';
import { EnvironmentVariables } from '../../config/env.validation';
import { BalanceTotals } from '../domain/balance-totals';
import { TransactionType } from '../domain/transaction-type.enum';
import { RedisBalanceSummaryCache } from '../infrastructure/redis-balance-summary.cache';
import { BalanceSummaryService } from './balance-summary.service';
import { TransactionsService } from './transactions.service';

const TTL_SECONDS = 60;

interface PlainSummary {
  currentBalance: string;
  totalCredits: string;
  totalDebits: string;
  transactionCount: number;
}

describe('BalanceSummaryService', () => {
  const ana = randomUUID();
  const luis = randomUUID();
  let accountsService: AccountsService;
  let transactions: InMemoryTransactionsRepository;
  let redis: InMemoryRedis;
  let transactionsService: TransactionsService;
  let service: BalanceSummaryService;
  let accountId: string;
  let summarizeCalls: number;

  const record = (type: TransactionType, amount: string) =>
    transactionsService.create(ana, {
      accountId,
      type,
      amount,
      idempotencyKey: randomUUID(),
    });

  const summary = async (userId = ana): Promise<PlainSummary> => {
    const result = await service.getForUser(userId, accountId);
    return {
      currentBalance: result.currentBalance.toString(),
      totalCredits: result.totalCredits.toString(),
      totalDebits: result.totalDebits.toString(),
      transactionCount: result.transactionCount,
    };
  };

  const cachedEntry = (): { version: string } & Record<string, unknown> =>
    JSON.parse(redis.store.get(`balance-summary:${accountId}`)!.value) as {
      version: string;
    };

  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const config = new ConfigService<EnvironmentVariables, true>({
      MAX_ACCOUNTS_PER_USER: 5,
      MAX_TRANSACTION_AMOUNT: '1000.00',
      BALANCE_SUMMARY_CACHE_TTL_SECONDS: TTL_SECONDS,
    });
    accountsService = new AccountsService(
      new InMemoryAccountsRepository(),
      config,
    );
    transactions = new InMemoryTransactionsRepository();
    summarizeCalls = 0;
    const summarize = transactions.summarize.bind(transactions);
    jest.spyOn(transactions, 'summarize').mockImplementation((id) => {
      summarizeCalls++;
      return summarize(id);
    });
    redis = new InMemoryRedis();
    const cache = new RedisBalanceSummaryCache(redis.asClient(), config);
    transactionsService = new TransactionsService(
      new InMemoryTransactionRunner(),
      transactions,
      cache,
      accountsService,
      config,
    );
    service = new BalanceSummaryService(transactions, cache, accountsService);
    accountId = (
      await accountsService.create(ana, {
        type: AccountType.SAVINGS,
        currency: Currency.USD,
      })
    ).id;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('summarizes the ledger with the balance it leaves', async () => {
    await record(TransactionType.CREDIT, '500.00');
    await record(TransactionType.DEBIT, '120.25');
    await record(TransactionType.CREDIT, '20.10');

    const result = await service.getForUser(ana, accountId);

    expect(result).toMatchObject({ accountId, currency: Currency.USD });
    expect(await summary()).toEqual({
      currentBalance: '399.85',
      totalCredits: '520.10',
      totalDebits: '120.25',
      transactionCount: 3,
    });
    expect(result.currentBalance.toCents()).toBe(
      (await accountsService.getForUser(accountId, ana)).balance,
    );
  });

  it('answers zeros for an account without transactions', async () => {
    expect(await summary()).toEqual({
      currentBalance: '0.00',
      totalCredits: '0.00',
      totalDebits: '0.00',
      transactionCount: 0,
    });
  });

  it('stores a miss in the cache with the account version and the TTL', async () => {
    await record(TransactionType.CREDIT, '75.00');
    const account = await accountsService.getForUser(accountId, ana);

    await summary();

    expect(summarizeCalls).toBe(1);
    expect(cachedEntry()).toEqual({
      version: account.updatedAt.toISOString(),
      totalCredits: '7500',
      totalDebits: '0',
      transactionCount: 1,
    });
    expect(redis.store.get(`balance-summary:${accountId}`)?.ttlSeconds).toBe(
      TTL_SECONDS,
    );
  });

  it('reports lifetime totals above the BIGINT maximum and recomputes them instead of caching', async () => {
    const config = new ConfigService<EnvironmentVariables, true>({
      MAX_TRANSACTION_AMOUNT: Money.MAX.toString(),
      BALANCE_SUMMARY_CACHE_TTL_SECONDS: TTL_SECONDS,
    });
    const uncapped = new TransactionsService(
      new InMemoryTransactionRunner(),
      transactions,
      new RedisBalanceSummaryCache(redis.asClient(), config),
      accountsService,
      config,
    );
    for (const [type, amount] of [
      [TransactionType.CREDIT, Money.MAX.toString()],
      [TransactionType.DEBIT, Money.MAX.toString()],
      [TransactionType.CREDIT, '1.00'],
    ] as const) {
      await uncapped.create(ana, {
        accountId,
        type,
        amount,
        idempotencyKey: randomUUID(),
      });
    }

    const expected = {
      currentBalance: '1.00',
      totalCredits: '92233720368547759.07',
      totalDebits: '92233720368547758.07',
      transactionCount: 3,
    };
    expect(await summary()).toEqual(expected);
    expect(await summary()).toEqual(expected);
    expect(summarizeCalls).toBe(2);
  });

  it('serves a hit from the cache without querying the ledger', async () => {
    await record(TransactionType.CREDIT, '75.00');
    const computed = await summary();

    const cached = await summary();

    expect(cached).toEqual(computed);
    expect(summarizeCalls).toBe(1);
  });

  it('recomputes after a new transaction', async () => {
    await record(TransactionType.CREDIT, '75.00');
    await summary();

    await record(TransactionType.DEBIT, '25.00');

    expect(await summary()).toMatchObject({
      currentBalance: '50.00',
      transactionCount: 2,
    });
    expect(summarizeCalls).toBe(2);
  });

  it('never serves a summary computed just before a transaction committed', async () => {
    await record(TransactionType.CREDIT, '100.00');
    const summarize = jest
      .mocked(transactions.summarize)
      .getMockImplementation()!;
    // The ledger is read, then a debit commits and invalidates the cache, and
    // only then does the stale summary reach Redis.
    jest
      .spyOn(transactions, 'summarize')
      .mockImplementationOnce(async (id): Promise<BalanceTotals> => {
        const stale = await summarize(id);
        await record(TransactionType.DEBIT, '40.00');
        return stale;
      });

    const raced = await summary();

    expect(raced.currentBalance).toBe('100.00');
    expect(redis.store.has(`balance-summary:${accountId}`)).toBe(true);
    expect(await summary()).toMatchObject({
      currentBalance: '60.00',
      transactionCount: 2,
    });
  });

  it('ignores a malformed cache entry', async () => {
    await record(TransactionType.CREDIT, '10.00');
    redis.store.set(`balance-summary:${accountId}`, { value: 'not json' });

    expect(await summary()).toMatchObject({ currentBalance: '10.00' });
    expect(summarizeCalls).toBe(1);
  });

  it('answers from the database when Redis is down', async () => {
    await record(TransactionType.CREDIT, '30.00');
    redis.down = true;

    expect(await summary()).toEqual({
      currentBalance: '30.00',
      totalCredits: '30.00',
      totalDebits: '0.00',
      transactionCount: 1,
    });
    expect(jest.mocked(Logger.prototype.error)).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Balance summary cache read failed',
        accountId,
      }),
    );
    expect(jest.mocked(Logger.prototype.error)).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Balance summary cache write failed',
        accountId,
      }),
    );
  });

  it('answers NOT_FOUND for an account of another user and caches nothing', async () => {
    await expect(summary(luis)).rejects.toBeInstanceOf(AccountNotFoundError);
    expect(redis.store.size).toBe(0);
  });
});
