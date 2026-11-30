import { Args, Mutation, Resolver } from '@nestjs/graphql';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { TransactionsService } from '../application/transactions.service';
import { CreateTransactionInput } from './create-transaction.input';
import { TransactionObject } from './transaction.object';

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
}
