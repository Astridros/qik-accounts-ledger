import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

/**
 * Another operation held the account longer than lock_timeout. Expected under
 * contention, not a bug: the client can retry with the same idempotency key.
 */
export class AccountBusyError extends DomainError {
  readonly code = ErrorCode.CONFLICT;

  constructor() {
    super('Account is busy, retry the request');
  }
}
