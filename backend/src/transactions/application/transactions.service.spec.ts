import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { InMemoryAccountsRepository } from '../../../test/support/in-memory-accounts.repository';
import { InMemoryTransactionRunner } from '../../../test/support/in-memory-transaction-runner';
import { InMemoryTransactionsRepository } from '../../../test/support/in-memory-transactions.repository';
import { AccountsService } from '../../accounts/application/accounts.service';
import { AccountNotFoundError } from '../../accounts/domain/account-not-found.error';
import { AccountType } from '../../accounts/domain/account-type.enum';
import { Currency } from '../../accounts/domain/currency.enum';
import { InsufficientFundsError } from '../../accounts/domain/insufficient-funds.error';
import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { EnvironmentVariables } from '../../config/env.validation';
import { IdempotencyKeyConflictError } from '../domain/idempotency-key-conflict.error';
import { TransactionType } from '../domain/transaction-type.enum';
import { BalanceSummaryCache } from './balance-summary.cache';
import {
  CreateTransactionCommand,
  TransactionsService,
} from './transactions.service';

class InMemoryBalanceSummaryCache implements BalanceSummaryCache {
  readonly cached = new Set<string>();

  invalidate(accountId: string): Promise<void> {
    this.cached.delete(accountId);
    return Promise.resolve();
  }
}

describe('TransactionsService', () => {
  const ana = randomUUID();
  const luis = randomUUID();
  let accountsService: AccountsService;
  let transactions: InMemoryTransactionsRepository;
  let cache: InMemoryBalanceSummaryCache;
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
    });
    accountsService = new AccountsService(
      new InMemoryAccountsRepository(),
      config,
    );
    transactions = new InMemoryTransactionsRepository();
    cache = new InMemoryBalanceSummaryCache();
    service = new TransactionsService(
      new InMemoryTransactionRunner(),
      transactions,
      cache,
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
      cache.cached.add(accountId);

      await service.create(ana, command());

      expect(cache.cached.has(accountId)).toBe(false);
    });
  });

  describe('idempotency', () => {
    it('returns the original transaction for a retry with the same data', async () => {
      const first = command({ amount: '75.00', description: 'Rent' });
      const original = await service.create(ana, first);

      const retried = await service.create(ana, { ...first, amount: '75' });

      expect(retried.id).toBe(original.id);
      expect(transactions.allOf(accountId)).toHaveLength(1);
      expect(await balanceOf(accountId)).toBe(7_500n);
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
});
