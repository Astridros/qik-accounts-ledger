import { amountFromInput, InvalidAmountError, parseAmount } from './amount';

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

describe('amountFromInput', () => {
  it.each([
    ['1500', '1500.00'],
    ['1500.5', '1500.50'],
    ['0.05', '0.05'],
    ['07.5', '7.50'],
    [' 300 ', '300.00'],
    ['99999999999999999.99', '99999999999999999.99'],
  ])('normalizes %p to %p', (text, amount) => {
    expect(amountFromInput(text)).toBe(amount);
  });

  it.each([
    ['empty', ''],
    ['zero', '0'],
    ['zero with decimals', '0.00'],
    ['negative', '-5'],
    ['with a comma', '1,500.00'],
    ['with three decimals', '1.234'],
    ['with a trailing dot', '15.'],
    ['without units', '.5'],
    ['with 18 integer digits', '100000000000000000'],
    ['not a number', 'mil'],
  ])('rejects an amount %s', (_case, text) => {
    expect(() => amountFromInput(text)).toThrow(InvalidAmountError);
  });
});
