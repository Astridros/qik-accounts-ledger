import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { DatabaseModule } from '../database/database.module';
import { BALANCE_SUMMARY_CACHE } from './application/balance-summary.cache';
import { TransactionsService } from './application/transactions.service';
import { TRANSACTIONS_REPOSITORY } from './domain/transactions.repository';
import { RedisBalanceSummaryCache } from './infrastructure/redis-balance-summary.cache';
import { TypeOrmTransactionsRepository } from './infrastructure/typeorm-transactions.repository';
import { TransactionsResolver } from './presentation/transactions.resolver';

@Module({
  imports: [DatabaseModule, AccountsModule],
  providers: [
    TransactionsService,
    TransactionsResolver,
    {
      provide: TRANSACTIONS_REPOSITORY,
      useClass: TypeOrmTransactionsRepository,
    },
    { provide: BALANCE_SUMMARY_CACHE, useClass: RedisBalanceSummaryCache },
  ],
})
export class TransactionsModule {}
