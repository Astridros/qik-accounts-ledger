import { AccountType, Currency } from '../domain/account';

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
} as const;

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  SAVINGS: 'Ahorros',
  CHECKING: 'Corriente',
};

export const CURRENCY_LABELS: Record<Currency, string> = {
  DOP: 'Pesos dominicanos (DOP)',
  USD: 'Dólares estadounidenses (USD)',
};
