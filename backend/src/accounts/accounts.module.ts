import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsService } from './application/accounts.service';
import { Account } from './domain/account.entity';
import { ACCOUNTS_REPOSITORY } from './domain/accounts.repository';
import { TypeOrmAccountsRepository } from './infrastructure/typeorm-accounts.repository';
import { AccountsResolver } from './presentation/accounts.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([Account])],
  providers: [
    AccountsService,
    AccountsResolver,
    { provide: ACCOUNTS_REPOSITORY, useClass: TypeOrmAccountsRepository },
  ],
  exports: [AccountsService],
})
export class AccountsModule {}
