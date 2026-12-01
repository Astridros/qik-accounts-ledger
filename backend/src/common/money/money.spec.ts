import { InvalidAmountError } from './invalid-amount.error';
import { Money } from './money';

const MAX_CENTS = 9_223_372_036_854_775_807n;

describe('Money', () => {
  describe('parse', () => {
    it.each([
      ['0', 0n],
      ['0.5', 50n],
      ['10.5', 1050n],
      ['1500.00', 150000n],
      ['0.01', 1n],
      ['92233720368547758.07', MAX_CENTS],
    ])('parses %s as %s cents', (value, cents) => {
      expect(Money.parse(value).toCents()).toBe(cents);
    });

    it.each([
      '',
      '-1',
      '+1',
      '1.234',
      '1.',
      '.5',
      '1e3',
      ' 1',
      '1 ',
      '01',
      '1,000.00',
      'abc',
      '92233720368547758.08',
      '100000000000000000',
    ])('rejects %p as BAD_USER_INPUT', (value) => {
      let error: unknown;
      try {
        Money.parse(value);
      } catch (thrown) {
        error = thrown;
      }

      expect(error).toBeInstanceOf(InvalidAmountError);
      expect(error).toMatchObject({ code: 'BAD_USER_INPUT' });
    });
  });

  describe('fromCents', () => {
    it('rejects negative values', () => {
      expect(() => Money.fromCents(-1n)).toThrow(RangeError);
    });

    it('accepts computed values above the BIGINT maximum, such as lifetime totals', () => {
      expect(Money.fromCents(MAX_CENTS + 1n).toString()).toBe(
        '92233720368547758.08',
      );
    });
  });

  describe('MAX', () => {
    it('is the largest amount a BIGINT column of cents can hold', () => {
      expect(Money.MAX.toCents()).toBe(MAX_CENTS);
      expect(Money.MAX.toString()).toBe('92233720368547758.07');
    });
  });

  describe('toString', () => {
    it.each([
      [0n, '0.00'],
      [5n, '0.05'],
      [50n, '0.50'],
      [150000n, '1500.00'],
      [MAX_CENTS, '92233720368547758.07'],
    ])('formats %s cents as %s', (cents, text) => {
      expect(Money.fromCents(cents).toString()).toBe(text);
    });

    it('round-trips through parse', () => {
      expect(Money.parse(Money.parse('42.1').toString()).toCents()).toBe(4210n);
    });
  });

  describe('arithmetic', () => {
    it('adds and subtracts without losing cents', () => {
      const a = Money.parse('0.10');
      const b = Money.parse('0.20');

      expect(a.add(b).toString()).toBe('0.30');
      expect(b.subtract(a).toString()).toBe('0.10');
    });

    it('refuses to go below zero', () => {
      expect(() => Money.parse('1.00').subtract(Money.parse('1.01'))).toThrow(
        RangeError,
      );
    });

    it('adds past the maximum, which only the stored values must respect', () => {
      expect(Money.MAX.add(Money.MAX).toCents()).toBe(MAX_CENTS * 2n);
    });
  });

  describe('comparison', () => {
    it('compares by value', () => {
      const ten = Money.parse('10');

      expect(ten.equals(Money.parse('10.00'))).toBe(true);
      expect(ten.equals(Money.parse('10.01'))).toBe(false);
      expect(Money.parse('10.01').isGreaterThan(ten)).toBe(true);
      expect(ten.isGreaterThan(ten)).toBe(false);
    });

    it('knows zero', () => {
      expect(Money.ZERO.isZero()).toBe(true);
      expect(Money.parse('0.00').isZero()).toBe(true);
      expect(Money.parse('0.01').isZero()).toBe(false);
    });
  });
});
