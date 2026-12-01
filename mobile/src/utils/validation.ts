import { AccountType, Currency } from '../domain/account';
import { amountFromInput } from '../domain/amount';
import { TransactionType } from '../domain/transaction';
import { isLaterDay } from './date-range';

/**
 * Format checks that only help the user fill the forms; the backend applies
 * the real rules and its answer always wins.
 */

export const PASSWORD_GUIDE =
  'Mínimo 8 caracteres, con al menos una letra y un número.';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FULL_NAME_MAX_LENGTH = 100;
// bcrypt ignores bytes after 72, so the backend rejects longer passwords.
const PASSWORD_MAX_BYTES = 72;

export type FieldErrors<TField extends string> = Partial<
  Record<TField, string>
>;

export type LoginValues = {
  email: string;
  password: string;
};

export type RegisterValues = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

function fullNameError(fullName: string): string | undefined {
  const trimmed = fullName.trim();
  if (!trimmed) return 'Ingresa tu nombre.';
  if (trimmed.length > FULL_NAME_MAX_LENGTH) {
    return `El nombre admite hasta ${FULL_NAME_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}

function emailError(email: string): string | undefined {
  if (!email.trim()) return 'Ingresa tu correo.';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Ingresa un correo válido.';
  return undefined;
}

function newPasswordError(password: string): string | undefined {
  if (!password) return 'Ingresa una contraseña.';
  const meetsPolicy =
    password.length >= 8 && /\p{L}/u.test(password) && /\d/.test(password);
  if (!meetsPolicy) return 'La contraseña no cumple los requisitos.';
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return 'La contraseña es demasiado larga.';
  }
  return undefined;
}

function withoutEmpty<TField extends string>(
  errors: Record<TField, string | undefined>,
): FieldErrors<TField> {
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message !== undefined),
  ) as FieldErrors<TField>;
}

export function validateLogin(
  values: LoginValues,
): FieldErrors<keyof LoginValues> {
  return withoutEmpty({
    email: emailError(values.email),
    password: values.password ? undefined : 'Ingresa tu contraseña.',
  });
}

export function validateRegister(
  values: RegisterValues,
): FieldErrors<keyof RegisterValues> {
  return withoutEmpty({
    fullName: fullNameError(values.fullName),
    email: emailError(values.email),
    password: newPasswordError(values.password),
    confirmPassword:
      values.confirmPassword === values.password
        ? undefined
        : 'Las contraseñas no coinciden.',
  });
}

export type NewAccountValues = {
  type: AccountType | null;
  currency: Currency | null;
};

export function validateNewAccount(
  values: NewAccountValues,
): FieldErrors<keyof NewAccountValues> {
  return withoutEmpty({
    type: values.type ? undefined : 'Elige el tipo de cuenta.',
    currency: values.currency ? undefined : 'Elige la moneda.',
  });
}

export const TRANSACTION_DESCRIPTION_MAX_LENGTH = 140;

export type NewTransactionValues = {
  type: TransactionType | null;
  amount: string;
  description: string;
};

const AMOUNT_WITH_COMMA =
  'Usa punto para los decimales, sin separador de miles (ejemplo: 1500.00).';

function amountError(text: string): string | undefined {
  const value = text.trim();
  if (!value) return 'Ingresa el monto.';
  // Not converted: "1,500" could mean 1500 or 1.5.
  if (value.includes(',')) return AMOUNT_WITH_COMMA;
  try {
    amountFromInput(value);
    return undefined;
  } catch {
    return /^0+(\.0{1,2})?$/.test(value)
      ? 'El monto debe ser mayor que cero.'
      : 'Ingresa un monto válido, con hasta dos decimales (ejemplo: 1500.00).';
  }
}

export function validateNewTransaction(
  values: NewTransactionValues,
): FieldErrors<keyof NewTransactionValues> {
  return withoutEmpty({
    type: values.type ? undefined : 'Elige el tipo de transacción.',
    amount: amountError(values.amount),
    description:
      values.description.trim().length > TRANSACTION_DESCRIPTION_MAX_LENGTH
        ? `La descripción admite hasta ${TRANSACTION_DESCRIPTION_MAX_LENGTH} caracteres.`
        : undefined,
  });
}

/** The movement filter is inclusive by day, so only a later "from" is invalid. */
export function dateRangeError(
  from: Date | null,
  to: Date | null,
): string | undefined {
  return from && to && isLaterDay(from, to)
    ? 'La fecha «Desde» no puede ser posterior a «Hasta».'
    : undefined;
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}
