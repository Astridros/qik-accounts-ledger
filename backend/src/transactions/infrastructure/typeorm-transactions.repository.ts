import { Injectable } from '@nestjs/common';
import { TransactionContext } from '../../database/transaction-runner';
import { entityManagerOf } from '../../database/typeorm-transaction-runner';
import { Transaction } from '../domain/transaction.entity';
import { TransactionsRepository } from '../domain/transactions.repository';

@Injectable()
export class TypeOrmTransactionsRepository implements TransactionsRepository {
  findByIdempotencyKey(
    context: TransactionContext,
    accountId: string,
    idempotencyKey: string,
  ): Promise<Transaction | null> {
    return entityManagerOf(context).findOneBy(Transaction, {
      accountId,
      idempotencyKey,
    });
  }

  insert(
    context: TransactionContext,
    transaction: Transaction,
  ): Promise<Transaction> {
    return entityManagerOf(context).save(transaction);
  }
}
