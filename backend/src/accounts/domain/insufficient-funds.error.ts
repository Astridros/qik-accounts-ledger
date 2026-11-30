import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

export class InsufficientFundsError extends DomainError {
  readonly code = ErrorCode.INSUFFICIENT_FUNDS;

  constructor() {
    super('Insufficient funds');
  }
}
