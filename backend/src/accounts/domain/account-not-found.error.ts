import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

/** Also used for accounts of other users, so callers never learn they exist. */
export class AccountNotFoundError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor() {
    super('Account not found');
  }
}
