import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../../config/env.validation';
import { TransactionContext } from '../../database/transaction-runner';
import { Account } from '../domain/account.entity';
import { generateAccountNumber } from '../domain/account-number';
import { AccountNotFoundError } from '../domain/account-not-found.error';
import { AccountNumberTakenError } from '../domain/account-number-taken.error';
import { AccountType } from '../domain/account-type.enum';
import {
  ACCOUNTS_REPOSITORY,
  type AccountsRepository,
} from '../domain/accounts.repository';
import { Currency } from '../domain/currency.enum';

export interface CreateAccountCommand {
  type: AccountType;
  currency: Currency;
}

// Collisions are already unlikely (9e9 numbers); retries only cover bad luck.
const ACCOUNT_NUMBER_ATTEMPTS = 5;

@Injectable()
export class AccountsService {
  private readonly maxAccountsPerUser: number;

  constructor(
    @Inject(ACCOUNTS_REPOSITORY)
    private readonly accountsRepository: AccountsRepository,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.maxAccountsPerUser = config.get('MAX_ACCOUNTS_PER_USER', {
      infer: true,
    });
  }

  async create(
    userId: string,
    command: CreateAccountCommand,
  ): Promise<Account> {
    for (let attempt = 1; ; attempt++) {
      const account = Account.open({
        userId,
        ...command,
        accountNumber: generateAccountNumber(),
      });
      try {
        return await this.accountsRepository.insertWithinLimit(
          account,
          this.maxAccountsPerUser,
        );
      } catch (error) {
        if (
          !(error instanceof AccountNumberTakenError) ||
          attempt === ACCOUNT_NUMBER_ATTEMPTS
        ) {
          throw error;
        }
      }
    }
  }

  listForUser(userId: string): Promise<Account[]> {
    return this.accountsRepository.findAllByUser(userId);
  }

  async getForUser(id: string, userId: string): Promise<Account> {
    const account = await this.accountsRepository.findByIdForUser(id, userId);
    if (!account) {
      throw new AccountNotFoundError();
    }
    return account;
  }

  /**
   * Returns an account of the user locked until the given transaction ends,
   * so balance changes on it are serialized.
   */
  async lockForUser(
    context: TransactionContext,
    id: string,
    userId: string,
  ): Promise<Account> {
    const account = await this.accountsRepository.lockByIdForUser(
      context,
      id,
      userId,
    );
    if (!account) {
      throw new AccountNotFoundError();
    }
    return account;
  }

  /** Persists the balance of an account previously locked in the same transaction. */
  updateBalance(context: TransactionContext, account: Account): Promise<void> {
    return this.accountsRepository.updateBalance(context, account);
  }
}
