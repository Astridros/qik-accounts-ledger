import { ErrorCode } from './error-code';

export interface ErrorDetail {
  field: string;
  messages: string[];
}

/**
 * Base class for expected business errors. Its message is part of the public
 * contract, so it must never carry internal data (SQL, ids of other users, stack).
 */
export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;

  protected constructor(
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = new.target.name;
  }
}
