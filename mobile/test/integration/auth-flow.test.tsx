import { fireEvent, render, screen } from '@testing-library/react-native';
import { App } from '../../src/App';
import { TOKEN_KEY } from '../../src/api/token-storage';
import {
  AUTH_RESPONSE,
  callsTo,
  graphqlData,
  installFetchMock,
  jsonResponse,
  lastBodyTo,
  lastHeadersTo,
  meResponse,
  mockApi,
} from '../fetch';
import { secureStore } from '../secure-store';

const LOGIN_INTRO = 'Ingresa con tu correo y contraseña.';
const GREETING = 'Hola, Ana Pérez';

async function register() {
  await fireEvent.press(screen.getByRole('button', { name: 'Registrarme' }));
  await fireEvent.changeText(
    await screen.findByLabelText('Nombre completo'),
    'Ana Pérez',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Correo'),
    'ana@example.com',
  );
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'Secreta123');
  await fireEvent.changeText(
    screen.getByLabelText('Confirmar contraseña'),
    'Secreta123',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Registrarme' }));
}

async function login(password: string) {
  await fireEvent.changeText(
    screen.getByLabelText('Correo'),
    'ana@example.com',
  );
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('Authentication flow', () => {
  beforeEach(installFetchMock);

  it('registers, greets the user, signs out and signs back in', async () => {
    mockApi({
      '/auth/register': () => jsonResponse(201, AUTH_RESPONSE),
      '/auth/login': [
        () =>
          jsonResponse(401, {
            code: 'UNAUTHENTICATED',
            message: 'Invalid email or password',
          }),
        () => jsonResponse(200, AUTH_RESPONSE),
      ],
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [] }),
    });

    await render(<App />);
    expect(await screen.findByText(LOGIN_INTRO)).toBeOnTheScreen();

    // Registration enters directly and the name comes from the me query.
    await register();
    expect(await screen.findByText(GREETING)).toBeOnTheScreen();
    expect(lastBodyTo('/auth/register')).not.toHaveProperty('confirmPassword');
    expect(lastHeadersTo('Me').authorization).toBe(
      `Bearer ${AUTH_RESPONSE.accessToken}`,
    );
    expect(secureStore.get(TOKEN_KEY)).toBe(AUTH_RESPONSE.accessToken);

    // Signing out deletes the token and returns to login.
    await fireEvent.press(
      screen.getByRole('button', { name: 'Cerrar sesión' }),
    );
    expect(await screen.findByText(LOGIN_INTRO)).toBeOnTheScreen();
    expect(secureStore.has(TOKEN_KEY)).toBe(false);

    // A wrong password is explained in Spanish and keeps the user out.
    await login('Incorrecta1');
    expect(
      await screen.findByText('Correo o contraseña incorrectos.'),
    ).toBeOnTheScreen();
    expect(secureStore.has(TOKEN_KEY)).toBe(false);

    // The right one signs in again; the cache was cleared, so me is asked again.
    await login('Secreta123');
    expect(await screen.findByText(GREETING)).toBeOnTheScreen();
    expect(callsTo('Me')).toBe(2);
  });
});
