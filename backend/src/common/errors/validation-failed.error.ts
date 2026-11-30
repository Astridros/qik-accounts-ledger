import { DomainError, ErrorDetail } from './domain-error';
import { ErrorCode } from './error-code';

export class ValidationFailedError extends DomainError {
  readonly code = ErrorCode.BAD_USER_INPUT;

  constructor(details: ErrorDetail[]) {
    super('Validation failed', details);
  }
}
