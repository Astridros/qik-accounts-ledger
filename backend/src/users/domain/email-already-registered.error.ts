import { DomainError } from '../../common/errors/domain-error';
import { ErrorCode } from '../../common/errors/error-code';

export class EmailAlreadyRegisteredError extends DomainError {
  readonly code = ErrorCode.CONFLICT;

  constructor() {
    super('Email is already registered');
  }
}
