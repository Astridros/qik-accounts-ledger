import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { Money } from '../../common/money/money';
import { parseTransactionAmount } from './transaction-amount';

const MAX = Money.parse('1000.00');

function failureOf(value: string): unknown {
  try {
    parseTransactionAmount(value, MAX);
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('parseTransactionAmount', () => {
  it.each([
    ['0.01', 1n],
    ['20', 2_000n],
    ['250.5', 25_050n],
    ['1000.00', 100_000n],
  ])('accepts %s', (value, cents) => {
    expect(parseTransactionAmount(value, MAX).toCents()).toBe(cents);
  });

  it.each(['-5', '1.234', 'abc', '1e3', '', ' 10'])(
    'rejects the malformed amount %p on the amount field',
    (value) => {
      const error = failureOf(value);

      expect(error).toBeInstanceOf(ValidationFailedError);
      expect(error).toMatchObject({
        code: 'BAD_USER_INPUT',
        details: [
          {
            field: 'amount',
            messages: [
              'amount must be a decimal string with up to 2 decimals, e.g. "1500.00"',
            ],
          },
        ],
      });
    },
  );

  it.each(['0', '0.00'])('rejects %s as not positive', (value) => {
    expect(failureOf(value)).toMatchObject({
      code: 'BAD_USER_INPUT',
      details: [
        { field: 'amount', messages: ['amount must be greater than 0.00'] },
      ],
    });
  });

  it('rejects one cent above the limit', () => {
    expect(failureOf('1000.01')).toMatchObject({
      code: 'BAD_USER_INPUT',
      details: [
        { field: 'amount', messages: ['amount must not exceed 1000.00'] },
      ],
    });
  });
});
