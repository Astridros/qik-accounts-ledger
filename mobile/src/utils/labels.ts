import { AccountType, Currency } from '../domain/account';
import { TransactionType } from '../domain/transaction';

/**
 * Texts shown in more than one place. An action keeps the same name on every
 * screen (button, header and link alike), so it is written only here.
 */
export const ACTIONS = {
  signIn: 'Iniciar sesión',
  signUp: 'Registrarme',
  signOut: 'Cerrar sesión',
  retry: 'Reintentar',
  newAccount: 'Nueva cuenta',
  createAccount: 'Crear cuenta',
  newTransaction: 'Nueva transacción',
  recordTransaction: 'Registrar',
  clear: 'Quitar',
} as const;

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  CREDIT: 'Crédito',
  DEBIT: 'Débito',
};

/** Options of the type filter: every movement, only credits or only debits. */
export const TRANSACTION_FILTER_LABELS: Record<
  TransactionType | 'ALL',
  string
> = {
  ALL: 'Todos',
  CREDIT: 'Créditos',
  DEBIT: 'Débitos',
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  SAVINGS: 'Ahorros',
  CHECKING: 'Corriente',
};

export const CURRENCY_LABELS: Record<Currency, string> = {
  DOP: 'Pesos dominicanos (DOP)',
  USD: 'Dólares estadounidenses (USD)',
};
