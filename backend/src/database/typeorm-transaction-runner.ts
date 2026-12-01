import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { TransactionContext, TransactionRunner } from './transaction-runner';

export class TypeOrmTransactionContext extends TransactionContext {
  constructor(readonly manager: EntityManager) {
    super();
  }
}

/** Unwraps the transaction for TypeORM repositories; any other context is a wiring bug. */
export function entityManagerOf(context: TransactionContext): EntityManager {
  if (!(context instanceof TypeOrmTransactionContext)) {
    throw new TypeError('Expected a TypeORM transaction context');
  }
  return context.manager;
}

@Injectable()
export class TypeOrmTransactionRunner implements TransactionRunner {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  run<T>(work: (context: TransactionContext) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) =>
      work(new TypeOrmTransactionContext(manager)),
    );
  }
}
