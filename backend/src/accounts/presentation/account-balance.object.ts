import { Field, ID, ObjectType } from '@nestjs/graphql';
import { Money } from '../../common/money/money';
import { Account } from '../domain/account.entity';
import { Currency } from '../domain/currency.enum';
import './graphql-enums';

@ObjectType('AccountBalance', { description: 'Current balance of an account' })
export class AccountBalanceObject {
  @Field(() => ID, { description: 'Account id (UUID)' })
  accountId: string;

  @Field({
    description:
      'Current balance as a decimal string with two decimals, e.g. "1500.00"',
  })
  balance: string;

  @Field(() => Currency, {
    description: 'Currency of the balance and of every transaction',
  })
  currency: Currency;

  static fromEntity(account: Account): AccountBalanceObject {
    return {
      accountId: account.id,
      balance: Money.fromCents(account.balance).toString(),
      currency: account.currency,
    };
  }
}
