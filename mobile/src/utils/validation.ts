import { AccountType, Currency } from '../domain/account';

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

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}
