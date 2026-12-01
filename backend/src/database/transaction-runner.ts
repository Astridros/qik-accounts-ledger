export const TRANSACTION_RUNNER = Symbol('TRANSACTION_RUNNER');

/**
 * Opaque handle of an open database transaction. Application services pass it
 * between modules without knowing what is inside; only repositories unwrap it.
 */
export abstract class TransactionContext {
  protected constructor() {}
}

export interface TransactionRunner {
  /** Runs work in one database transaction: commits if it resolves, rolls back if it throws. */
  run<T>(work: (context: TransactionContext) => Promise<T>): Promise<T>;
}
