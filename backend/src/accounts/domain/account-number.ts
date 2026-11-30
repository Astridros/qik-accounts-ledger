import { randomInt } from 'node:crypto';

const MIN_ACCOUNT_NUMBER = 1_000_000_000;
const MAX_ACCOUNT_NUMBER_EXCLUSIVE = 10_000_000_000;

/** Random 10-digit number without a leading zero; uniqueness is enforced by the database. */
export function generateAccountNumber(): string {
  return randomInt(MIN_ACCOUNT_NUMBER, MAX_ACCOUNT_NUMBER_EXCLUSIVE).toString();
}
