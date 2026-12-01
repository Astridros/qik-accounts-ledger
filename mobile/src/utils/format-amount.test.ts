import { parseAmount } from '../domain/amount';
import { formatAmount } from './format-amount';

describe('formatAmount', () => {
  it.each([
    ['0.00', 'DOP', 'RD$0.00'],
    ['5.10', 'USD', 'US$5.10'],
    ['999.99', 'DOP', 'RD$999.99'],
    ['1500.00', 'DOP', 'RD$1,500.00'],
    ['1234567.89', 'USD', 'US$1,234,567.89'],
  ] as const)('formats %s %s as %s', (amount, currency, expected) => {
    expect(formatAmount(parseAmount(amount), currency)).toBe(expected);
  });

  it('keeps every digit of amounts a number could not hold exactly', () => {
    // 2^53 + 1 units: as a number the last digit would round to ...992.
    expect(formatAmount(parseAmount('9007199254740993.01'), 'DOP')).toBe(
      'RD$9,007,199,254,740,993.01',
    );
  });
});
