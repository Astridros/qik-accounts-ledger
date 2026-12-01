import { Currency } from '../domain/account';
import { Amount } from '../domain/amount';

const CURRENCY_SYMBOLS: Record<Currency, string> = {
  DOP: 'RD$',
  USD: 'US$',
};

function groupThousands(units: string): string {
  return units.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** "1234567.89" in DOP → "RD$1,234,567.89". Works on the string, never on a number. */
export function formatAmount(amount: Amount, currency: Currency): string {
  const [units, cents] = amount.split('.');
  return `${CURRENCY_SYMBOLS[currency]}${groupThousands(units)}.${cents}`;
}
