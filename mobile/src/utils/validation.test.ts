import { validateLogin, validateRegister } from './validation';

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
