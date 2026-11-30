import { Inject, Injectable } from '@nestjs/common';
import { AccountsService } from '../../accounts/application/accounts.service';
import { Currency } from '../../accounts/domain/currency.enum';
import { Money } from '../../common/money/money';
import { balanceOf, BalanceTotals } from '../domain/balance-totals';
import {
  TRANSACTIONS_REPOSITORY,
  type TransactionsRepository,
} from '../domain/transactions.repository';
import {
  BALANCE_SUMMARY_CACHE,
  type BalanceSummaryCache,
} from './balance-summary.cache';

export interface BalanceSummary extends BalanceTotals {
  accountId: string;
  currency: Currency;
  currentBalance: Money;
}

@Injectable()
export class BalanceSummaryService {
  constructor(
    @Inject(TRANSACTIONS_REPOSITORY)
    private readonly transactionsRepository: TransactionsRepository,
    @Inject(BALANCE_SUMMARY_CACHE)
    private readonly balanceSummaryCache: BalanceSummaryCache,
    private readonly accountsService: AccountsService,
  ) {}

  /** Lifetime totals of an account of the user, served from the cache when still current. */
  async getForUser(userId: string, accountId: string): Promise<BalanceSummary> {
    const account = await this.accountsService.getForUser(accountId, userId);
    const totals = await this.totalsOf(
      account.id,
      account.updatedAt.toISOString(),
    );
    return {
      accountId: account.id,
      currency: account.currency,
      currentBalance: balanceOf(totals),
      ...totals,
    };
  }

  /**
   * The version (the account's updatedAt) is read before the totals are
   * computed. A summary computed just before a transaction commits is stored
   * under the old version, so even if it lands in Redis after that
   * transaction's invalidation it is never served as current.
   */
  private async totalsOf(
    accountId: string,
    version: string,
  ): Promise<BalanceTotals> {
    const cached = await this.balanceSummaryCache.get(accountId, version);
    if (cached) {
      return cached;
    }
    const totals = await this.transactionsRepository.summarize(accountId);
    await this.balanceSummaryCache.set(accountId, version, totals);
    return totals;
  }
}
