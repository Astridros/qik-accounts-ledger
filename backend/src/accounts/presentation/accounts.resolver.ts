import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { AccountsService } from '../application/accounts.service';
import { AccountBalanceObject } from './account-balance.object';
import { AccountIdArgs } from './account-id.args';
import { AccountObject } from './account.object';
import { CreateAccountInput } from './create-account.input';

@Resolver(() => AccountObject)
export class AccountsResolver {
  constructor(private readonly accountsService: AccountsService) {}

  @Mutation(() => AccountObject, {
    description: 'Opens an account for the authenticated user',
  })
  async createAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: CreateAccountInput,
  ): Promise<AccountObject> {
    const account = await this.accountsService.create(user.id, input);
    return AccountObject.fromEntity(account);
  }

  @Query(() => [AccountObject], {
    description: 'Accounts of the authenticated user, oldest first',
  })
  async accounts(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AccountObject[]> {
    const accounts = await this.accountsService.listForUser(user.id);
    return accounts.map((account) => AccountObject.fromEntity(account));
  }

  @Query(() => AccountObject, {
    description: 'An account of the authenticated user',
  })
  async account(
    @CurrentUser() user: AuthenticatedUser,
    @Args() { id }: AccountIdArgs,
  ): Promise<AccountObject> {
    const account = await this.accountsService.getForUser(id, user.id);
    return AccountObject.fromEntity(account);
  }

  @Query(() => AccountBalanceObject, {
    description:
      'Current balance and currency of an account of the authenticated user',
  })
  async accountBalance(
    @CurrentUser() user: AuthenticatedUser,
    @Args() { id }: AccountIdArgs,
  ): Promise<AccountBalanceObject> {
    const account = await this.accountsService.getForUser(id, user.id);
    return AccountBalanceObject.fromEntity(account);
  }
}
