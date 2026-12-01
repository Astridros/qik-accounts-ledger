import { InvalidAmountError } from './invalid-amount.error';

const CENTS_PER_UNIT = 100n;

// Largest value a PostgreSQL BIGINT column can hold, in cents.
const MAX_CENTS = 9_223_372_036_854_775_807n;

// Plain decimal without sign, exponent, spaces or leading zeros. The integer
// part is capped at 17 digits so BigInt never parses an unbounded string.
const DECIMAL_PATTERN = /^(0|[1-9]\d{0,16})(?:\.(\d{1,2}))?$/;

/**
 * Non-negative amount of money stored as integer cents. Every amount and
 * balance in the system goes through this type; floats are never used.
 */
export class Money {
  static readonly ZERO = new Money(0n);

  private constructor(private readonly cents: bigint) {}

  static fromCents(cents: bigint): Money {
    if (cents < 0n || cents > MAX_CENTS) {
      throw new RangeError('Money must be between 0 and the BIGINT maximum');
    }
    return new Money(cents);
  }

  /** Parses the API representation ("1500.00"); rejects anything else as BAD_USER_INPUT. */
  static parse(value: string): Money {
    const match = DECIMAL_PATTERN.exec(value);
    if (!match) {
      throw new InvalidAmountError();
    }
    const [, units, decimals = ''] = match;
    const cents =
      BigInt(units) * CENTS_PER_UNIT + BigInt(decimals.padEnd(2, '0'));
    if (cents > MAX_CENTS) {
      throw new InvalidAmountError();
    }
    return new Money(cents);
  }

  add(other: Money): Money {
    return Money.fromCents(this.cents + other.cents);
  }

  subtract(other: Money): Money {
    return Money.fromCents(this.cents - other.cents);
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }

  isGreaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }

  isZero(): boolean {
    return this.cents === 0n;
  }

  toCents(): bigint {
    return this.cents;
  }

  /** API representation: always two decimals, e.g. "1500.00". */
  toString(): string {
    const units = this.cents / CENTS_PER_UNIT;
    const decimals = (this.cents % CENTS_PER_UNIT).toString().padStart(2, '0');
    return `${units}.${decimals}`;
  }
}
