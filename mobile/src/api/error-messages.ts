import { ErrorCode, toApiError } from './errors';

/**
 * The only place where errors become text for the user. The API messages are
 * technical and in English, so they are never shown: each code maps to Spanish.
 */
const MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: 'Tu sesión expiró. Inicia sesión de nuevo.',
  NOT_FOUND: 'No encontramos lo que buscas.',
  BAD_USER_INPUT: 'Revisa los datos ingresados.',
  INSUFFICIENT_FUNDS: 'Saldo insuficiente para esta operación.',
  CONFLICT: 'No se pudo completar la operación. Inténtalo de nuevo.',
  TOO_MANY_REQUESTS:
    'Demasiados intentos. Espera un minuto e inténtalo de nuevo.',
  INTERNAL_SERVER_ERROR:
    'Ocurrió un error en el servidor. Inténtalo más tarde.',
  NETWORK_ERROR:
    'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
  TIMEOUT: 'El servidor tardó demasiado en responder. Inténtalo de nuevo.',
  UNKNOWN: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
};

/** Operations where a code means something more specific than its general message. */
export type ErrorContext =
  'login' | 'register' | 'createAccount' | 'account' | 'createTransaction';

const CONTEXT_MESSAGES: Record<
  ErrorContext,
  Partial<Record<ErrorCode, string>>
> = {
  login: { UNAUTHENTICATED: 'Correo o contraseña incorrectos.' },
  register: { CONFLICT: 'Ya existe una cuenta con ese correo.' },
  createAccount: {
    CONFLICT: 'Alcanzaste el máximo de cuentas permitidas.',
  },
  account: { NOT_FOUND: 'No encontramos esta cuenta.' },
  createTransaction: {
    INSUFFICIENT_FUNDS: 'Saldo insuficiente para este débito.',
    BAD_USER_INPUT: 'Revisa el monto y la descripción.',
    CONFLICT: 'La cuenta está ocupada con otra operación. Inténtalo de nuevo.',
    NOT_FOUND: 'No encontramos esta cuenta.',
  },
};

export function messageFor(error: unknown, context?: ErrorContext): string {
  const { code } = toApiError(error);
  return (context && CONTEXT_MESSAGES[context][code]) ?? MESSAGES[code];
}

/** Shown on every signed-in screen while the device has no network. */
export const OFFLINE_NOTICE =
  'Sin conexión. Estás viendo los últimos datos guardados.';

/** Writes are never queued: money only moves with a live connection. */
export const OFFLINE_WRITE_BLOCKED =
  'Necesitas conexión para enviar esta operación.';
