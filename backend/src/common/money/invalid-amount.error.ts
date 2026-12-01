import { DomainError } from '../errors/domain-error';
import { ErrorCode } from '../errors/error-code';

export class InvalidAmountError extends DomainError {
  readonly code = ErrorCode.BAD_USER_INPUT;

  constructor() {
    super(
      'Amount must be a non-negative decimal string with up to 2 decimals, e.g. "1500.00"',
    );
  }
}
