import { InvalidAmountError, parseAmount } from './amount';

describe('parseAmount', () => {
  it.each(['0.00', '0.05', '1500.00', '999999999999999999.99'])(
    'accepts %s as sent by the API',
    (value) => {
      expect(parseAmount(value)).toBe(value);
    },
  );

  it.each([
    ['without decimals', '1500'],
    ['with one decimal', '1.5'],
    ['with three decimals', '1.500'],
    ['negative', '-1.00'],
    ['with exponent', '1e3'],
    ['with a leading zero', '01.00'],
    ['with a thousands separator', '1,500.00'],
    ['with spaces', ' 1.00'],
    ['empty', ''],
    ['not a number', 'abc'],
  ])('rejects an amount %s', (_case, value) => {
    expect(() => parseAmount(value)).toThrow(InvalidAmountError);
  });
});
