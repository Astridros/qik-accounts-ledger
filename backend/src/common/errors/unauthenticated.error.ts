import { DomainError } from './domain-error';
import { ErrorCode } from './error-code';

export class UnauthenticatedError extends DomainError {
  readonly code = ErrorCode.UNAUTHENTICATED;

  constructor() {
    super('Authentication required');
  }
}
