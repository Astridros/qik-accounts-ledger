import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module';
import { DatabaseModule } from '../database/database.module';
import { BALANCE_SUMMARY_CACHE } from './application/balance-summary.cache';
import { BalanceSummaryService } from './application/balance-summary.service';
import { TransactionsService } from './application/transactions.service';
import { Transaction } from './domain/transaction.entity';
import { TRANSACTIONS_REPOSITORY } from './domain/transactions.repository';
import { RedisBalanceSummaryCache } from './infrastructure/redis-balance-summary.cache';
import { TypeOrmTransactionsRepository } from './infrastructure/typeorm-transactions.repository';
import { BalanceSummaryResolver } from './presentation/balance-summary.resolver';
import { TransactionsResolver } from './presentation/transactions.resolver';

@Module({
  imports: [
    DatabaseModule,
    AccountsModule,
    TypeOrmModule.forFeature([Transaction]),
  ],
  providers: [
    TransactionsService,
    BalanceSummaryService,
    TransactionsResolver,
    BalanceSummaryResolver,
    {
      provide: TRANSACTIONS_REPOSITORY,
      useClass: TypeOrmTransactionsRepository,
    },
    { provide: BALANCE_SUMMARY_CACHE, useClass: RedisBalanceSummaryCache },
  ],
})
export class TransactionsModule {}
