import { Args, Query, Resolver } from '@nestjs/graphql';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { BalanceSummaryService } from '../application/balance-summary.service';
import { BalanceSummaryArgs } from './balance-summary.args';
import { BalanceSummaryObject } from './balance-summary.object';

@Resolver(() => BalanceSummaryObject)
export class BalanceSummaryResolver {
  constructor(private readonly balanceSummaryService: BalanceSummaryService) {}

  @Query(() => BalanceSummaryObject, {
    description:
      'Current balance, total credits, total debits and transaction count of an account of the authenticated user',
  })
  async balanceSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Args() { accountId }: BalanceSummaryArgs,
  ): Promise<BalanceSummaryObject> {
    const summary = await this.balanceSummaryService.getForUser(
      user.id,
      accountId,
    );
    return BalanceSummaryObject.fromSummary(summary);
  }
}
