import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

/** Same error for unknown email and wrong password, to avoid user enumeration. */
export class InvalidCredentialsError extends DomainError {
  readonly code = ErrorCode.UNAUTHENTICATED;

  constructor() {
    super('Invalid email or password');
  }
}
