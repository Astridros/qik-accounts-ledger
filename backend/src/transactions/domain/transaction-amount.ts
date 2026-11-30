import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { InvalidAmountError } from '../../common/money/invalid-amount.error';
import { Money } from '../../common/money/money';

const FIELD = 'amount';

function invalid(message: string): ValidationFailedError {
  return new ValidationFailedError([{ field: FIELD, messages: [message] }]);
}

function parseFormat(value: string): Money {
  try {
    return Money.parse(value);
  } catch (error) {
    if (error instanceof InvalidAmountError) {
      throw invalid(
        'amount must be a decimal string with up to 2 decimals, e.g. "1500.00"',
      );
    }
    throw error;
  }
}

/** Amount of a single transaction: well formed, greater than zero and at most max. */
export function parseTransactionAmount(value: string, max: Money): Money {
  const amount = parseFormat(value);
  if (amount.isZero()) {
    throw invalid('amount must be greater than 0.00');
  }
  if (amount.isGreaterThan(max)) {
    throw invalid(`amount must not exceed ${max.toString()}`);
  }
  return amount;
}
