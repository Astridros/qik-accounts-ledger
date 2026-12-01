import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { messageFor } from './error-messages';
import { ApiError, ERROR_CODES, fromErrorResponse } from './errors';

function graphqlError(code: string, message = 'Technical message') {
  return new CombinedGraphQLErrors({
    data: null,
    errors: [{ message, extensions: { code } }],
  });
}

describe('messageFor', () => {
  it.each([
    ['UNAUTHENTICATED', 'Tu sesión expiró. Inicia sesión de nuevo.'],
    ['NOT_FOUND', 'No encontramos lo que buscas.'],
    ['BAD_USER_INPUT', 'Revisa los datos ingresados.'],
    ['INSUFFICIENT_FUNDS', 'Saldo insuficiente para esta operación.'],
    ['CONFLICT', 'No se pudo completar la operación. Inténtalo de nuevo.'],
    [
      'TOO_MANY_REQUESTS',
      'Demasiados intentos. Espera un minuto e inténtalo de nuevo.',
    ],
    [
      'INTERNAL_SERVER_ERROR',
      'Ocurrió un error en el servidor. Inténtalo más tarde.',
    ],
    [
      'NETWORK_ERROR',
      'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
    ],
    [
      'TIMEOUT',
      'El servidor tardó demasiado en responder. Inténtalo de nuevo.',
    ],
    ['UNKNOWN', 'Ocurrió un error inesperado. Inténtalo de nuevo.'],
  ] as const)('translates %s to Spanish', (code, message) => {
    expect(messageFor(new ApiError(code))).toBe(message);
  });

  it('has a message for every code', () => {
    for (const code of ERROR_CODES) {
      expect(messageFor(new ApiError(code))).not.toBe('');
    }
  });

  it('explains wrong credentials when logging in', () => {
    expect(messageFor(new ApiError('UNAUTHENTICATED'), 'login')).toBe(
      'Correo o contraseña incorrectos.',
    );
  });

  it('explains a taken email when registering', () => {
    expect(messageFor(new ApiError('CONFLICT'), 'register')).toBe(
      'Ya existe una cuenta con ese correo.',
    );
  });

  it('explains the account limit when opening an account', () => {
    expect(messageFor(new ApiError('CONFLICT'), 'createAccount')).toBe(
      'Alcanzaste el máximo de cuentas permitidas.',
    );
  });

  it.each([
    ['INSUFFICIENT_FUNDS', 'Saldo insuficiente para este débito.'],
    ['BAD_USER_INPUT', 'Revisa el monto y la descripción.'],
    [
      'CONFLICT',
      'La cuenta está ocupada con otra operación. Inténtalo de nuevo.',
    ],
    ['NOT_FOUND', 'No encontramos esta cuenta.'],
  ] as const)('explains %s when recording a transaction', (code, message) => {
    expect(messageFor(new ApiError(code), 'createTransaction')).toBe(message);
  });

  it('names the account when it is not found', () => {
    expect(messageFor(new ApiError('NOT_FOUND'), 'account')).toBe(
      'No encontramos esta cuenta.',
    );
  });

  it('uses the general message for codes the context does not change', () => {
    expect(messageFor(new ApiError('TOO_MANY_REQUESTS'), 'login')).toBe(
      'Demasiados intentos. Espera un minuto e inténtalo de nuevo.',
    );
  });

  it('translates the code of a GraphQL error, never its English message', () => {
    const message = messageFor(graphqlError('NOT_FOUND', 'Account not found'));

    expect(message).toBe('No encontramos lo que buscas.');
    expect(message).not.toContain('Account');
  });

  it('treats an unknown GraphQL code as unexpected', () => {
    expect(messageFor(graphqlError('SOMETHING_NEW'))).toBe(
      'Ocurrió un error inesperado. Inténtalo de nuevo.',
    );
  });

  it('reports a 5xx without GraphQL body as a server error', () => {
    const error = new ServerError('Bad gateway', {
      response: new Response('<html>', { status: 502 }),
      bodyText: '<html>',
    });

    expect(messageFor(error)).toBe(
      'Ocurrió un error en el servidor. Inténtalo más tarde.',
    );
  });

  it('treats anything else as unexpected', () => {
    expect(messageFor('boom')).toBe(
      'Ocurrió un error inesperado. Inténtalo de nuevo.',
    );
  });
});

describe('fromErrorResponse', () => {
  it('keeps the code and details of the backend body', () => {
    const details = [{ field: 'email', messages: ['email must be an email'] }];

    expect(
      fromErrorResponse(400, {
        code: 'BAD_USER_INPUT',
        message: 'Validation failed',
        details,
      }),
    ).toMatchObject({ code: 'BAD_USER_INPUT', details });
  });

  it.each([
    [401, 'UNAUTHENTICATED'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [429, 'TOO_MANY_REQUESTS'],
    [400, 'BAD_USER_INPUT'],
    [503, 'INTERNAL_SERVER_ERROR'],
  ])('falls back to the status %i without a known body', (status, code) => {
    expect(fromErrorResponse(status, null).code).toBe(code);
  });
});
