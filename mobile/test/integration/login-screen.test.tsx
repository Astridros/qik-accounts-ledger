import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { App } from '../../src/App';
import { TOKEN_KEY } from '../../src/api/token-storage';
import {
  API,
  AUTH_RESPONSE,
  fetchMock,
  installFetchMock,
  jsonResponse,
  meResponse,
  NETWORK_FAILURES,
  sentBody,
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

  it('signs in and opens the home screen', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, AUTH_RESPONSE))
      .mockResolvedValueOnce(meResponse());

    await openAndSubmit(' ana@example.com ', 'Secreta123');

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/auth/login`);
    expect(sentBody(0)).toEqual({
      email: 'ana@example.com',
      password: 'Secreta123',
    });
    expect(secureStore.get(TOKEN_KEY)).toBe(AUTH_RESPONSE.accessToken);
  });

  it('blocks the form and shows progress while signing in', async () => {
    let respond: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );

    await openAndSubmit('ana@example.com', 'Secreta123');

    expect(submitButton()).toBeBusy();
    expect(submitButton()).toBeDisabled();
    expect(screen.getByLabelText('Correo')).toBeDisabled();
    expect(
      screen.getByRole('button', { name: '¿No tienes usuario? Regístrate' }),
    ).toBeDisabled();

    respond(jsonResponse(500, { code: 'INTERNAL_SERVER_ERROR', message: '' }));
    await waitFor(() => expect(submitButton()).toBeEnabled());
  });

  it('explains wrong credentials in Spanish, never the API message', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, {
        code: 'UNAUTHENTICATED',
        message: 'Invalid email or password',
      }),
    );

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
      fetchMock.mockRejectedValueOnce(failure());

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
