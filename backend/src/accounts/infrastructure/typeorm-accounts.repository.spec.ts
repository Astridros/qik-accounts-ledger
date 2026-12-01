import { randomUUID } from 'node:crypto';
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { TypeOrmTransactionContext } from '../../database/typeorm-transaction-runner';
import { AccountBusyError } from '../domain/account-busy.error';
import { AccountType } from '../domain/account-type.enum';
import { Account } from '../domain/account.entity';
import { Currency } from '../domain/currency.enum';
import { TypeOrmAccountsRepository } from './typeorm-accounts.repository';

const LOCK_TIMEOUT = { code: '55P03' };
const CONNECTION_FAILURE = { code: '08006' };

function queryFailed(driverError: object): QueryFailedError {
  return new QueryFailedError('SELECT ...', [], driverError as Error);
}

function repositoryWith(dataSource: object): TypeOrmAccountsRepository {
  return new TypeOrmAccountsRepository(
    {} as Repository<Account>,
    dataSource as DataSource,
  );
}

function expectAccountBusy(error: unknown): void {
  expect(error).toBeInstanceOf(AccountBusyError);
  expect(error).toMatchObject({
    code: 'CONFLICT',
    message: 'Account is busy, retry the request',
  });
}

describe('TypeOrmAccountsRepository', () => {
  describe('lockByIdForUser', () => {
    const lockFailingWith = (driverError: object) => {
      const manager = {
        findOne: () => Promise.reject(queryFailed(driverError)),
      };
      return repositoryWith({}).lockByIdForUser(
        new TypeOrmTransactionContext(manager as unknown as EntityManager),
        randomUUID(),
        randomUUID(),
      );
    };

    it('translates a lock timeout into CONFLICT "Account is busy"', async () => {
      expectAccountBusy(
        await lockFailingWith(LOCK_TIMEOUT).catch((e: unknown) => e),
      );
    });

    it('lets any other database error through unchanged', async () => {
      const error = await lockFailingWith(CONNECTION_FAILURE).catch(
        (e: unknown) => e,
      );

      expect(error).toBeInstanceOf(QueryFailedError);
    });
  });

  describe('insertWithinLimit', () => {
    const insertFailingWith = (driverError: object) => {
      const dataSource = {
        transaction: () => Promise.reject(queryFailed(driverError)),
      };
      const account = Account.open({
        userId: randomUUID(),
        type: AccountType.SAVINGS,
        currency: Currency.DOP,
        accountNumber: '1234567890',
      });
      return repositoryWith(dataSource).insertWithinLimit(account, 10);
    };

    it('translates a lock timeout on the creation lock into CONFLICT "Account is busy"', async () => {
      expectAccountBusy(
        await insertFailingWith(LOCK_TIMEOUT).catch((e: unknown) => e),
      );
    });

    it('lets any other database error through unchanged', async () => {
      const error = await insertFailingWith(CONNECTION_FAILURE).catch(
        (e: unknown) => e,
      );

      expect(error).toBeInstanceOf(QueryFailedError);
    });
  });
});
