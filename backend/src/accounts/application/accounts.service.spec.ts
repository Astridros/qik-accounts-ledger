import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { InMemoryAccountsRepository } from '../../../test/support/in-memory-accounts.repository';
import { Money } from '../../common/money/money';
import { EnvironmentVariables } from '../../config/env.validation';
import { TransactionContext } from '../../database/transaction-runner';
import { AccountLimitReachedError } from '../domain/account-limit-reached.error';
import { AccountNotFoundError } from '../domain/account-not-found.error';
import { generateAccountNumber } from '../domain/account-number';
import { AccountNumberTakenError } from '../domain/account-number-taken.error';
import { AccountType } from '../domain/account-type.enum';
import { Currency } from '../domain/currency.enum';
import { AccountsService } from './accounts.service';

// Keeps the real generator but lets a test force collisions.
jest.mock('../domain/account-number', () => {
  const actual = jest.requireActual<{ generateAccountNumber: () => string }>(
    '../domain/account-number',
  );
  return { generateAccountNumber: jest.fn(actual.generateAccountNumber) };
});

function nextAccountNumbers(...numbers: string[]): void {
  for (const number of numbers) {
    jest.mocked(generateAccountNumber).mockReturnValueOnce(number);
  }
}

const savingsDop = { type: AccountType.SAVINGS, currency: Currency.DOP };
const MAX_ACCOUNTS = 3;

describe('AccountsService', () => {
  const ana = randomUUID();
  const luis = randomUUID();
  let service: AccountsService;

  beforeEach(() => {
    const config = new ConfigService<EnvironmentVariables, true>({
      MAX_ACCOUNTS_PER_USER: MAX_ACCOUNTS,
    });
    service = new AccountsService(new InMemoryAccountsRepository(), config);
  });

  describe('create', () => {
    it('opens an account for the user with a zero balance', async () => {
      const account = await service.create(ana, {
        type: AccountType.CHECKING,
        currency: Currency.USD,
      });

      expect(account).toMatchObject({
        userId: ana,
        type: AccountType.CHECKING,
        currency: Currency.USD,
        balance: 0n,
        accountNumber: expect.stringMatching(/^[1-9]\d{9}$/) as string,
      });
    });

    it('retries with a new number when the generated one is taken', async () => {
      nextAccountNumbers('1111111111', '1111111111', '2222222222');
      await service.create(ana, savingsDop);

      const second = await service.create(luis, savingsDop);

      expect(second.accountNumber).toBe('2222222222');
    });

    it('gives up after five collisions without creating anything', async () => {
      nextAccountNumbers('1111111111');
      await service.create(ana, savingsDop);
      nextAccountNumbers(...Array<string>(5).fill('1111111111'));

      await expect(service.create(luis, savingsDop)).rejects.toBeInstanceOf(
        AccountNumberTakenError,
      );
      expect(await service.listForUser(luis)).toEqual([]);
    });

    it('rejects an account beyond the per-user limit as CONFLICT', async () => {
      for (let i = 0; i < MAX_ACCOUNTS; i++) {
        await service.create(ana, savingsDop);
      }

      const error = await service
        .create(ana, savingsDop)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AccountLimitReachedError);
      expect(error).toMatchObject({ code: 'CONFLICT' });
      expect(await service.listForUser(ana)).toHaveLength(MAX_ACCOUNTS);
      await expect(service.create(luis, savingsDop)).resolves.toMatchObject({
        userId: luis,
      });
    });
  });

  describe('listForUser', () => {
    it('returns only the accounts of the user, oldest first', async () => {
      const first = await service.create(ana, savingsDop);
      await service.create(luis, savingsDop);
      const second = await service.create(ana, {
        type: AccountType.CHECKING,
        currency: Currency.USD,
      });

      const accounts = await service.listForUser(ana);

      expect(accounts.map((a) => a.id)).toEqual([first.id, second.id]);
    });
  });

  describe('getForUser', () => {
    it('returns an account of the user', async () => {
      const created = await service.create(ana, savingsDop);

      await expect(service.getForUser(created.id, ana)).resolves.toMatchObject({
        id: created.id,
        accountNumber: created.accountNumber,
      });
    });

    it('answers NOT_FOUND for an account of another user', async () => {
      const created = await service.create(ana, savingsDop);

      await expect(service.getForUser(created.id, luis)).rejects.toBeInstanceOf(
        AccountNotFoundError,
      );
    });

    it('answers NOT_FOUND for an account that does not exist', async () => {
      await expect(service.getForUser(randomUUID(), ana)).rejects.toMatchObject(
        { code: 'NOT_FOUND', message: 'Account not found' },
      );
    });
  });

  describe('lockForUser and updateBalance', () => {
    const context = {} as TransactionContext;

    it('locks an account of the user and persists its new balance', async () => {
      const created = await service.create(ana, savingsDop);

      const locked = await service.lockForUser(context, created.id, ana);
      locked.credit(Money.parse('15.00'));
      await service.updateBalance(context, locked);

      const stored = await service.getForUser(created.id, ana);
      expect(stored.balance).toBe(1_500n);
    });

    it('answers NOT_FOUND for an account of another user', async () => {
      const created = await service.create(ana, savingsDop);

      await expect(
        service.lockForUser(context, created.id, luis),
      ).rejects.toBeInstanceOf(AccountNotFoundError);
    });
  });
});
