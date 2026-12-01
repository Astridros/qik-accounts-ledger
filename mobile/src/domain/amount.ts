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

// Digits with an optional dot and up to two decimals; 17 integer digits like the backend.
const INPUT_PATTERN = /^\d{1,17}(\.\d{1,2})?$/;

/**
 * What the user typed ("1500", "07.5") as an Amount ("1500.00", "7.50").
 * Checks the format and that it is positive; limits are the backend's call.
 */
export function amountFromInput(text: string): Amount {
  const value = text.trim();
  if (!INPUT_PATTERN.test(value)) {
    throw new InvalidAmountError(text);
  }
  const [units = '', decimals = ''] = value.split('.');
  const normalized = `${units.replace(/^0+(?=\d)/, '')}.${decimals.padEnd(2, '0')}`;
  if (normalized === '0.00') {
    throw new InvalidAmountError(text);
  }
  return normalized as Amount;
}
