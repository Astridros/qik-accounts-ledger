import {
  TransactionContext,
  TransactionRunner,
} from '../../src/database/transaction-runner';

class InMemoryTransactionContext extends TransactionContext {
  constructor() {
    super();
  }
}

/** Runs the work directly; the in-memory repositories ignore the context. */
export class InMemoryTransactionRunner implements TransactionRunner {
  run<T>(work: (context: TransactionContext) => Promise<T>): Promise<T> {
    return work(new InMemoryTransactionContext());
  }
}
