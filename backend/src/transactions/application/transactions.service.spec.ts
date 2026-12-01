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
import { BalanceLimitExceededError } from '../../accounts/domain/balance-limit-exceeded.error';
import { Currency } from '../../accounts/domain/currency.enum';
import { InsufficientFundsError } from '../../accounts/domain/insufficient-funds.error';
import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { Money } from '../../common/money/money';
import { EnvironmentVariables } from '../../config/env.validation';
import { IdempotencyKeyConflictError } from '../domain/idempotency-key-conflict.error';
import { TransactionType } from '../domain/transaction-type.enum';
import { RedisBalanceSummaryCache } from '../infrastructure/redis-balance-summary.cache';
import { encodeCursor } from './transaction-cursor';
import {
  CreateTransactionCommand,
  TransactionsService,
} from './transactions.service';

describe('TransactionsService', () => {
  const ana = randomUUID();
  const luis = randomUUID();
  let accountsService: AccountsService;
  let transactions: InMemoryTransactionsRepository;
  let redis: InMemoryRedis;
  let service: TransactionsService;
  let accountId: string;

  const command = (
    overrides: Partial<CreateTransactionCommand> = {},
  ): CreateTransactionCommand => ({
    accountId,
    type: TransactionType.CREDIT,
    amount: '100.00',
    idempotencyKey: randomUUID(),
    ...overrides,
  });

  const balanceOf = async (id: string, userId = ana): Promise<bigint> =>
    (await accountsService.getForUser(id, userId)).balance;

  beforeEach(async () => {
    const config = new ConfigService<EnvironmentVariables, true>({
      MAX_ACCOUNTS_PER_USER: 5,
      MAX_TRANSACTION_AMOUNT: '1000.00',
      BALANCE_SUMMARY_CACHE_TTL_SECONDS: 60,
    });
    accountsService = new AccountsService(
      new InMemoryAccountsRepository(),
      config,
    );
    transactions = new InMemoryTransactionsRepository();
    redis = new InMemoryRedis();
    service = new TransactionsService(
      new InMemoryTransactionRunner(),
      transactions,
      new RedisBalanceSummaryCache(redis.asClient(), config),
      accountsService,
      config,
    );
    accountId = (
      await accountsService.create(ana, {
        type: AccountType.SAVINGS,
        currency: Currency.DOP,
      })
    ).id;
  });

  describe('create', () => {
    it('records a credit and raises the balance', async () => {
      const transaction = await service.create(
        ana,
        command({ amount: '150.25', description: 'Salary' }),
      );

      expect(transaction).toMatchObject({
        id: expect.any(String) as string,
        accountId,
        type: TransactionType.CREDIT,
        amount: 15_025n,
        balanceAfter: 15_025n,
        description: 'Salary',
      });
      expect(await balanceOf(accountId)).toBe(15_025n);
    });

    it('records a debit and lowers the balance', async () => {
      await service.create(ana, command({ amount: '100.00' }));

      const debit = await service.create(
        ana,
        command({ type: TransactionType.DEBIT, amount: '30.50' }),
      );

      expect(debit.balanceAfter).toBe(6_950n);
      expect(await balanceOf(accountId)).toBe(6_950n);
    });

    it('stores a missing description as null', async () => {
      const transaction = await service.create(ana, command());

      expect(transaction.description).toBeNull();
    });

    it('rejects a debit above the balance and records nothing', async () => {
      await service.create(ana, command({ amount: '10.00' }));

      await expect(
        service.create(
          ana,
          command({ type: TransactionType.DEBIT, amount: '10.01' }),
        ),
      ).rejects.toBeInstanceOf(InsufficientFundsError);
      expect(await balanceOf(accountId)).toBe(1_000n);
      expect(transactions.allOf(accountId)).toHaveLength(1);
    });

    it('rejects an invalid amount before touching the account', async () => {
      await expect(
        service.create(ana, command({ accountId: randomUUID(), amount: '0' })),
      ).rejects.toBeInstanceOf(ValidationFailedError);
      await expect(
        service.create(ana, command({ amount: '1000.01' })),
      ).rejects.toMatchObject({ code: 'BAD_USER_INPUT' });
      expect(transactions.allOf(accountId)).toEqual([]);
    });

    it('answers NOT_FOUND for an account of another user and leaves it intact', async () => {
      await expect(service.create(luis, command())).rejects.toBeInstanceOf(
        AccountNotFoundError,
      );
      expect(await balanceOf(accountId)).toBe(0n);
      expect(transactions.allOf(accountId)).toEqual([]);
    });

    it('answers NOT_FOUND for an account that does not exist', async () => {
      await expect(
        service.create(ana, command({ accountId: randomUUID() })),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });

    it('invalidates the cached balance summary of the account', async () => {
      redis.store.set(`balance-summary:${accountId}`, { value: '{}' });

      await service.create(ana, command());

      expect(redis.store.size).toBe(0);
    });

    it('rejects a credit past the maximum balance and records nothing', async () => {
      const config = new ConfigService<EnvironmentVariables, true>({
        MAX_TRANSACTION_AMOUNT: Money.MAX.toString(),
        BALANCE_SUMMARY_CACHE_TTL_SECONDS: 60,
      });
      const uncapped = new TransactionsService(
        new InMemoryTransactionRunner(),
        transactions,
        new RedisBalanceSummaryCache(redis.asClient(), config),
        accountsService,
        config,
      );
      await uncapped.create(ana, command({ amount: Money.MAX.toString() }));
      redis.store.set(`balance-summary:${accountId}`, { value: '{}' });

      await expect(
        uncapped.create(ana, command({ amount: '0.01' })),
      ).rejects.toBeInstanceOf(BalanceLimitExceededError);
      expect(await balanceOf(accountId)).toBe(Money.MAX.toCents());
      expect(transactions.allOf(accountId)).toHaveLength(1);
      expect(redis.store.size).toBe(1);
    });
  });

  describe('idempotency', () => {
    afterEach(() => jest.restoreAllMocks());

    it('returns the original transaction for a retry with the same data, and logs the replay', async () => {
      const log = jest
        .spyOn(Logger.prototype, 'log')
        .mockImplementation(() => undefined);
      const first = command({ amount: '75.00', description: 'Rent' });
      const original = await service.create(ana, first);

      const retried = await service.create(ana, { ...first, amount: '75' });

      expect(retried.id).toBe(original.id);
      expect(transactions.allOf(accountId)).toHaveLength(1);
      expect(await balanceOf(accountId)).toBe(7_500n);
      expect(log).toHaveBeenCalledWith({
        message: 'Idempotent replay returned the original transaction',
        accountId,
        transactionId: original.id,
      });
    });

    it.each([
      ['amount', { amount: '75.01' }],
      ['type', { type: TransactionType.DEBIT }],
      ['description', { description: 'Other' }],
    ])(
      'answers CONFLICT when the key is reused with a different %s',
      async (_field, change) => {
        const first = command({ amount: '75.00', description: 'Rent' });
        await service.create(ana, first);

        await expect(
          service.create(ana, { ...first, ...change }),
        ).rejects.toBeInstanceOf(IdempotencyKeyConflictError);
        expect(transactions.allOf(accountId)).toHaveLength(1);
        expect(await balanceOf(accountId)).toBe(7_500n);
      },
    );

    it('scopes the key to the account', async () => {
      const other = await accountsService.create(ana, {
        type: AccountType.CHECKING,
        currency: Currency.USD,
      });
      const first = command();
      await service.create(ana, first);

      const second = await service.create(ana, {
        ...first,
        accountId: other.id,
      });

      expect(second.accountId).toBe(other.id);
      expect(await balanceOf(other.id)).toBe(10_000n);
    });
  });

  describe('listForUser', () => {
    const recordAll = async (
      ...types: TransactionType[]
    ): Promise<string[]> => {
      const ids: string[] = [];
      for (const type of types) {
        ids.push(
          (await service.create(ana, command({ type, amount: '1' }))).id,
        );
      }
      return ids;
    };

    it('pages newest first and continues exactly after the cursor', async () => {
      const ids = await recordAll(
        TransactionType.CREDIT,
        TransactionType.CREDIT,
        TransactionType.DEBIT,
      );

      const first = await service.listForUser(ana, { accountId, first: 2 });
      const second = await service.listForUser(ana, {
        accountId,
        first: 2,
        after: first.endCursor!,
      });

      expect(first.items.map((t) => t.id)).toEqual([ids[2], ids[1]]);
      expect(first.hasNextPage).toBe(true);
      expect(second.items.map((t) => t.id)).toEqual([ids[0]]);
      expect(second.hasNextPage).toBe(false);
    });

    it('filters by type and treats both date bounds as inclusive', async () => {
      const ids = await recordAll(
        TransactionType.CREDIT,
        TransactionType.DEBIT,
        TransactionType.CREDIT,
        TransactionType.CREDIT,
      );
      const createdAt = transactions.allOf(accountId).map((t) => t.createdAt);

      const page = await service.listForUser(ana, {
        accountId,
        type: TransactionType.CREDIT,
        from: createdAt[0],
        to: createdAt[2],
        first: 10,
      });

      expect(page.items.map((t) => t.id)).toEqual([ids[2], ids[0]]);
    });

    it('answers an empty page without a cursor', async () => {
      expect(await service.listForUser(ana, { accountId, first: 20 })).toEqual({
        items: [],
        hasNextPage: false,
        endCursor: null,
      });
    });

    it('rejects from later than to', async () => {
      await expect(
        service.listForUser(ana, {
          accountId,
          from: new Date('2026-11-30T10:00:00.001Z'),
          to: new Date('2026-11-30T10:00:00.000Z'),
          first: 20,
        }),
      ).rejects.toMatchObject({
        code: 'BAD_USER_INPUT',
        details: [
          { field: 'filter', messages: ['from must not be later than to'] },
        ],
      });
    });

    it.each([
      ['garbage', 'not-a-cursor'],
      ['an empty string', ''],
      [
        'an impossible date',
        encodeCursor({ createdAt: '2026-02-30T10:00:00.000000Z', id: luis }),
      ],
      [
        'a malformed id',
        encodeCursor({ createdAt: '2026-01-30T10:00:00.000000Z', id: '42' }),
      ],
      [
        'extra parts',
        Buffer.from(`2026-01-30T10:00:00.000000Z|${luis}|x`).toString(
          'base64url',
        ),
      ],
    ])('rejects %s as cursor', async (_case, after) => {
      await expect(
        service.listForUser(ana, { accountId, first: 20, after }),
      ).rejects.toMatchObject({
        code: 'BAD_USER_INPUT',
        details: [{ field: 'after' }],
      });
    });

    it('answers NOT_FOUND for an account of another user', async () => {
      await recordAll(TransactionType.CREDIT);

      await expect(
        service.listForUser(luis, { accountId, first: 20 }),
      ).rejects.toBeInstanceOf(AccountNotFoundError);
    });
  });
});
