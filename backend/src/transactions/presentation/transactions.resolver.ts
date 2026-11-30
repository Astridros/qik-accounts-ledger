import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { TransactionsService } from '../application/transactions.service';
import { CreateTransactionInput } from './create-transaction.input';
import { TransactionPageObject } from './transaction-page.object';
import { TransactionObject } from './transaction.object';
import { TransactionsArgs } from './transactions.args';

function toDate(value?: string | null): Date | undefined {
  return value ? new Date(value) : undefined;
}

@Resolver(() => TransactionObject)
export class TransactionsResolver {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Mutation(() => TransactionObject, {
    description:
      'Records a credit or debit on an account of the authenticated user. Idempotent by idempotencyKey.',
  })
  async createTransaction(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: CreateTransactionInput,
  ): Promise<TransactionObject> {
    const transaction = await this.transactionsService.create(user.id, input);
    return TransactionObject.fromEntity(transaction);
  }

  @Query(() => TransactionPageObject, {
    description:
      'Transactions of an account of the authenticated user, newest first, paginated by cursor. Each one carries balanceAfter, the balance history.',
  })
  async transactions(
    @CurrentUser() user: AuthenticatedUser,
    @Args() args: TransactionsArgs,
  ): Promise<TransactionPageObject> {
    const list = await this.transactionsService.listForUser(user.id, {
      accountId: args.accountId,
      type: args.filter?.type ?? undefined,
      from: toDate(args.filter?.from),
      to: toDate(args.filter?.to),
      first: args.first,
      after: args.after ?? undefined,
    });
    return TransactionPageObject.fromList(list);
  }
}
