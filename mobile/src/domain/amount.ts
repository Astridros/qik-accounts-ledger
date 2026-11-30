/**
 * Amount of money as the API sends it: a decimal string with exactly two
 * decimals ("1500.00"). It is never converted to a number, so no amount can
 * lose precision in the app.
 */
export type Amount = string & { readonly __brand: 'Amount' };

const AMOUNT_PATTERN = /^(0|[1-9]\d*)\.\d{2}$/;

export class InvalidAmountError extends Error {
  constructor(value: string) {
    super(`Invalid amount: ${JSON.stringify(value)}`);
    this.name = 'InvalidAmountError';
  }
}

export function parseAmount(value: string): Amount {
  if (!AMOUNT_PATTERN.test(value)) {
    throw new InvalidAmountError(value);
  }
  return value as Amount;
}
