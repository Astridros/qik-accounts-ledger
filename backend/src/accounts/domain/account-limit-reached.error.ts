import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

export class AccountLimitReachedError extends DomainError {
  readonly code = ErrorCode.CONFLICT;

  constructor(maxAccounts: number) {
    super(`A user can have at most ${maxAccounts} accounts`);
  }
}
