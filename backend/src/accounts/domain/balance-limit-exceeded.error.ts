import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

export class BalanceLimitExceededError extends DomainError {
  readonly code = ErrorCode.BAD_USER_INPUT;

  constructor() {
    super('Credit would exceed the maximum balance of an account');
  }
}
