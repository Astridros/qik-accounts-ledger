import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

export class IdempotencyKeyConflictError extends DomainError {
  readonly code = ErrorCode.CONFLICT;

  constructor() {
    super('Idempotency key was already used with different data');
  }
}
