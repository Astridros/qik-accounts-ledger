import { Field, ID, ObjectType } from '@nestjs/graphql';
import { Money } from '../../common/money/money';
import { Account } from '../domain/account.entity';
import { AccountType } from '../domain/account-type.enum';
import { Currency } from '../domain/currency.enum';
import './graphql-enums';

@ObjectType('Account', {
  description: 'A bank account of the authenticated user',
})
export class AccountObject {
  @Field(() => ID, { description: 'Account id (UUID)' })
  id: string;

  @Field({ description: '10-digit account number assigned by the bank' })
  accountNumber: string;

  @Field(() => AccountType, { description: 'Kind of account' })
  type: AccountType;

  @Field(() => Currency, {
    description: 'Currency of the balance and of every transaction',
  })
  currency: Currency;

  @Field({
    description:
      'Current balance as a decimal string with two decimals, e.g. "1500.00"',
  })
  balance: string;

  @Field({ description: 'When the account was opened' })
  createdAt: Date;

  @Field({ description: 'Last time the account changed' })
  updatedAt: Date;

  static fromEntity(account: Account): AccountObject {
    return {
      id: account.id,
      accountNumber: account.accountNumber,
      type: account.type,
      currency: account.currency,
      balance: Money.fromCents(account.balance).toString(),
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }
}
