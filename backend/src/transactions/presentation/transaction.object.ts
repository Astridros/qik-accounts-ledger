import { Field, ID, ObjectType } from '@nestjs/graphql';
import { Money } from '../../common/money/money';
import { Transaction } from '../domain/transaction.entity';
import { TransactionType } from '../domain/transaction-type.enum';
import './graphql-enums';

@ObjectType('Transaction', {
  description: 'An immutable credit or debit on an account',
})
export class TransactionObject {
  @Field(() => ID, { description: 'Transaction id (UUID)' })
  id: string;

  @Field(() => ID, { description: 'Account id (UUID)' })
  accountId: string;

  @Field(() => TransactionType, { description: 'CREDIT or DEBIT' })
  type: TransactionType;

  @Field({
    description: 'Amount as a decimal string with two decimals, e.g. "1500.00"',
  })
  amount: string;

  @Field({
    description: 'Balance of the account right after this transaction',
  })
  balanceAfter: string;

  @Field(() => String, { nullable: true, description: 'Optional note' })
  description: string | null;

  @Field({ description: 'When the transaction was recorded' })
  createdAt: Date;

  static fromEntity(transaction: Transaction): TransactionObject {
    return {
      id: transaction.id,
      accountId: transaction.accountId,
      type: transaction.type,
      amount: Money.fromCents(transaction.amount).toString(),
      balanceAfter: Money.fromCents(transaction.balanceAfter).toString(),
      description: transaction.description,
      createdAt: transaction.createdAt,
    };
  }
}
