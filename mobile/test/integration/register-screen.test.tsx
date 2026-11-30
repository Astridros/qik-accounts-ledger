import { fireEvent, render, screen } from '@testing-library/react-native';
import { App } from '../../src/App';
import { TOKEN_KEY } from '../../src/api/token-storage';
import {
  AUTH_RESPONSE,
  fetchMock,
  graphqlData,
  installFetchMock,
  jsonResponse,
  lastBodyTo,
  meResponse,
  mockApi,
} from '../fetch';
import { secureStore } from '../secure-store';

const VALID = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  password: 'Secreta123',
  confirmPassword: 'Secreta123',
};

async function openRegister() {
  await render(<App />);
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Registrarme' }),
  );
  await screen.findByLabelText('Confirmar contraseña');
}

async function fillAndSubmit(values: typeof VALID) {
  await fireEvent.changeText(
    screen.getByLabelText('Nombre completo'),
    values.fullName,
  );
  await fireEvent.changeText(screen.getByLabelText('Correo'), values.email);
  await fireEvent.changeText(
    screen.getByLabelText('Contraseña'),
    values.password,
  );
  await fireEvent.changeText(
    screen.getByLabelText('Confirmar contraseña'),
    values.confirmPassword,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Registrarme' }));
}

describe('Register screen', () => {
  beforeEach(installFetchMock);

  it('says the passwords do not match without calling the API', async () => {
    await openRegister();

    await fillAndSubmit({ ...VALID, confirmPassword: 'Secreta124' });

    expect(screen.getByText('Las contraseñas no coinciden.')).toBeOnTheScreen();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers and enters directly with the name of the user', async () => {
    mockApi({
      '/auth/register': () => jsonResponse(201, AUTH_RESPONSE),
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [] }),
    });
    await openRegister();

    await fillAndSubmit(VALID);

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(lastBodyTo('/auth/register')).toEqual({
      fullName: 'Ana Pérez',
      email: 'ana@example.com',
      password: 'Secreta123',
    });
    expect(secureStore.get(TOKEN_KEY)).toBe(AUTH_RESPONSE.accessToken);
  });

  it.each([
    [409, 'CONFLICT', 'Ya existe una cuenta con ese correo.'],
    [
      429,
      'TOO_MANY_REQUESTS',
      'Demasiados intentos. Espera un minuto e inténtalo de nuevo.',
    ],
    [400, 'BAD_USER_INPUT', 'Revisa los datos ingresados.'],
  ])(
    'explains a %i %s from the backend in Spanish',
    async (status, code, message) => {
      mockApi({
        '/auth/register': () =>
          jsonResponse(status, { code, message: 'Technical message' }),
      });
      await openRegister();

      await fillAndSubmit(VALID);

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.queryByText('Technical message')).toBeNull();
      expect(secureStore.has(TOKEN_KEY)).toBe(false);
    },
  );

  it('goes back to login', async () => {
    await openRegister();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Iniciar sesión' }),
    );

    expect(
      await screen.findByText('Ingresa con tu correo y contraseña.'),
    ).toBeOnTheScreen();
  });
});
