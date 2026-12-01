import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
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
  NETWORK_FAILURES,
} from '../fetch';
import { secureStore } from '../secure-store';

const submitButton = () =>
  screen.getByRole('button', { name: 'Iniciar sesión' });

async function openAndSubmit(email: string, password: string) {
  await render(<App />);
  await fireEvent.changeText(await screen.findByLabelText('Correo'), email);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), password);
  await fireEvent.press(submitButton());
}

describe('Login screen', () => {
  beforeEach(installFetchMock);

  it('signs in and opens the accounts screen', async () => {
    mockApi({
      '/auth/login': () => jsonResponse(200, AUTH_RESPONSE),
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [] }),
    });

    await openAndSubmit(' ana@example.com ', 'Secreta123');

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(lastBodyTo('/auth/login')).toEqual({
      email: 'ana@example.com',
      password: 'Secreta123',
    });
    expect(secureStore.get(TOKEN_KEY)).toBe(AUTH_RESPONSE.accessToken);
  });

  it('blocks the form and shows progress while signing in', async () => {
    let respond: (response: Response) => void = () => undefined;
    mockApi({
      '/auth/login': () =>
        new Promise<Response>((resolve) => {
          respond = resolve;
        }),
    });

    await openAndSubmit('ana@example.com', 'Secreta123');

    expect(submitButton()).toBeBusy();
    expect(submitButton()).toBeDisabled();
    expect(screen.getByLabelText('Correo')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Registrarme' })).toBeDisabled();

    respond(jsonResponse(500, { code: 'INTERNAL_SERVER_ERROR', message: '' }));
    await waitFor(() => expect(submitButton()).toBeEnabled());
  });

  it('explains wrong credentials in Spanish, never the API message', async () => {
    mockApi({
      '/auth/login': () =>
        jsonResponse(401, {
          code: 'UNAUTHENTICATED',
          message: 'Invalid email or password',
        }),
    });

    await openAndSubmit('ana@example.com', 'Incorrecta1');

    expect(
      await screen.findByText('Correo o contraseña incorrectos.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/Invalid email/)).toBeNull();
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });

  it.each(NETWORK_FAILURES)(
    'explains that the server cannot be reached and lets the user retry (%s)',
    async (_runtime, failure) => {
      mockApi({ '/auth/login': () => Promise.reject(failure()) });

      await openAndSubmit('ana@example.com', 'Secreta123');

      expect(
        await screen.findByText(
          'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
        ),
      ).toBeOnTheScreen();
      expect(submitButton()).toBeEnabled();
      expect(secureStore.has(TOKEN_KEY)).toBe(false);
    },
  );

  it('checks the format before calling the API', async () => {
    await openAndSubmit('ana@', '');

    expect(screen.getByText('Ingresa un correo válido.')).toBeOnTheScreen();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
