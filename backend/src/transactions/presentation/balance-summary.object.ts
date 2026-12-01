import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { Currency } from '../../accounts/domain/currency.enum';
import '../../accounts/presentation/graphql-enums';
import { BalanceSummary } from '../application/balance-summary.service';

@ObjectType('BalanceSummary', {
  description: 'Lifetime totals of an account',
})
export class BalanceSummaryObject {
  @Field(() => ID, { description: 'Account id (UUID)' })
  accountId: string;

  @Field(() => Currency, {
    description: 'Currency of the balance and of every transaction',
  })
  currency: Currency;

  @Field({
    description:
      'Current balance (totalCredits minus totalDebits) as a decimal string with two decimals, e.g. "1500.00"',
  })
  currentBalance: string;

  @Field({ description: 'Sum of every credit, e.g. "2000.00"' })
  totalCredits: string;

  @Field({ description: 'Sum of every debit, e.g. "500.00"' })
  totalDebits: string;

  @Field(() => Int, { description: 'Number of transactions recorded' })
  transactionCount: number;

  static fromSummary(summary: BalanceSummary): BalanceSummaryObject {
    return {
      accountId: summary.accountId,
      currency: summary.currency,
      currentBalance: summary.currentBalance.toString(),
      totalCredits: summary.totalCredits.toString(),
      totalDebits: summary.totalDebits.toString(),
      transactionCount: summary.transactionCount,
    };
  }
}
