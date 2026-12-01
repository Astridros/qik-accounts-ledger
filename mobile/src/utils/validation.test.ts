import {
  dateRangeError,
  validateLogin,
  validateNewTransaction,
  validateRegister,
} from './validation';

const VALID_REGISTER = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  password: 'Secreta123',
  confirmPassword: 'Secreta123',
};

describe('validateLogin', () => {
  it('accepts an email with surrounding spaces and any password', () => {
    expect(
      validateLogin({ email: ' ana@example.com ', password: 'x' }),
    ).toEqual({});
  });

  it.each([
    ['', 'Ingresa tu correo.'],
    ['ana@', 'Ingresa un correo válido.'],
    ['ana example.com', 'Ingresa un correo válido.'],
  ])('rejects the email %p', (email, message) => {
    expect(validateLogin({ email, password: 'x' })).toEqual({ email: message });
  });

  it('requires the password', () => {
    expect(validateLogin({ email: 'ana@example.com', password: '' })).toEqual({
      password: 'Ingresa tu contraseña.',
    });
  });
});

describe('validateRegister', () => {
  it('accepts valid values', () => {
    expect(validateRegister(VALID_REGISTER)).toEqual({});
  });

  it.each([
    ['empty', '', 'Ingresa una contraseña.'],
    ['short', 'Abc1234', 'La contraseña no cumple los requisitos.'],
    ['without digit', 'solotexto', 'La contraseña no cumple los requisitos.'],
    ['without letter', '12345678', 'La contraseña no cumple los requisitos.'],
    [
      'over 72 bytes',
      `ñ1${'ñ'.repeat(36)}`,
      'La contraseña es demasiado larga.',
    ],
  ])('rejects a password that is %s', (_case, password, message) => {
    expect(
      validateRegister({
        ...VALID_REGISTER,
        password,
        confirmPassword: password,
      }),
    ).toEqual({ password: message });
  });

  it('accepts letters outside ASCII like the backend', () => {
    expect(
      validateRegister({
        ...VALID_REGISTER,
        password: 'Ñandú2026',
        confirmPassword: 'Ñandú2026',
      }),
    ).toEqual({});
  });

  it('requires the confirmation to match', () => {
    expect(
      validateRegister({ ...VALID_REGISTER, confirmPassword: 'Secreta124' }),
    ).toEqual({ confirmPassword: 'Las contraseñas no coinciden.' });
  });

  it.each([
    ['   ', 'Ingresa tu nombre.'],
    ['a'.repeat(101), 'El nombre admite hasta 100 caracteres.'],
  ])('rejects the name %p', (fullName, message) => {
    expect(validateRegister({ ...VALID_REGISTER, fullName })).toEqual({
      fullName: message,
    });
  });
});

describe('validateNewTransaction', () => {
  const valid = { type: 'CREDIT' as const, amount: '1500', description: '' };

  it('accepts a positive amount with up to two decimals and no description', () => {
    expect(validateNewTransaction(valid)).toEqual({});
  });

  it('asks for the type and the amount', () => {
    expect(
      validateNewTransaction({ type: null, amount: ' ', description: '' }),
    ).toEqual({
      type: 'Elige el tipo de transacción.',
      amount: 'Ingresa el monto.',
    });
  });

  it.each(['1,500', '1500,50', '1,500.00'])(
    'explains how to write %p instead of guessing what the comma means',
    (amount) => {
      expect(validateNewTransaction({ ...valid, amount })).toEqual({
        amount:
          'Usa punto para los decimales, sin separador de miles (ejemplo: 1500.00).',
      });
    },
  );

  it.each(['0', '0.00', '000'])('rejects %p as not positive', (amount) => {
    expect(validateNewTransaction({ ...valid, amount })).toEqual({
      amount: 'El monto debe ser mayor que cero.',
    });
  });

  it.each(['1.234', '-5', 'mil', '.5'])('rejects the format %p', (amount) => {
    expect(validateNewTransaction({ ...valid, amount })).toEqual({
      amount:
        'Ingresa un monto válido, con hasta dos decimales (ejemplo: 1500.00).',
    });
  });

  it('limits the description to 140 characters after trimming', () => {
    expect(
      validateNewTransaction({
        ...valid,
        description: ` ${'a'.repeat(140)} `,
      }),
    ).toEqual({});
    expect(
      validateNewTransaction({ ...valid, description: 'a'.repeat(141) }),
    ).toEqual({ description: 'La descripción admite hasta 140 caracteres.' });
  });
});

describe('dateRangeError', () => {
  it('accepts an open range and a single day', () => {
    const day = new Date(2026, 10, 30, 8);
    expect(dateRangeError(null, day)).toBeUndefined();
    expect(dateRangeError(day, null)).toBeUndefined();
    expect(dateRangeError(day, new Date(2026, 10, 30, 7))).toBeUndefined();
  });

  it('rejects a from day after the to day', () => {
    expect(dateRangeError(new Date(2026, 10, 30), new Date(2026, 10, 29))).toBe(
      'La fecha «Desde» no puede ser posterior a «Hasta».',
    );
  });
});
