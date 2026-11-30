import { fireEvent, render, screen } from '@testing-library/react-native';
import { App } from '../../src/App';
import { TOKEN_KEY } from '../../src/api/token-storage';
import {
  API,
  fetchMock,
  graphqlErrorResponse,
  installFetchMock,
  meResponse,
  NETWORK_FAILURES,
  sentHeaders,
} from '../fetch';
import { secureStore } from '../secure-store';

const LOGIN_INTRO = 'Ingresa con tu correo y contraseña.';

describe('Session', () => {
  beforeEach(installFetchMock);

  it('restores a stored session and asks the backend for the user', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    fetchMock.mockResolvedValueOnce(meResponse());

    await render(<App />);

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/graphql`);
    expect(sentHeaders(0).authorization).toBe('Bearer stored-token');
  });

  it('returns to login and forgets the token when it has expired', async () => {
    secureStore.set(TOKEN_KEY, 'expired-token');
    fetchMock.mockResolvedValueOnce(graphqlErrorResponse('UNAUTHENTICATED'));

    await render(<App />);

    expect(await screen.findByText(LOGIN_INTRO)).toBeOnTheScreen();
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });

  it.each(NETWORK_FAILURES)(
    'keeps the session and offers a retry when the backend is down (%s)',
    async (_runtime, failure) => {
      secureStore.set(TOKEN_KEY, 'stored-token');
      fetchMock
        .mockRejectedValueOnce(failure())
        .mockResolvedValueOnce(meResponse());

      await render(<App />);

      expect(
        await screen.findByText(
          'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
        ),
      ).toBeOnTheScreen();
      expect(secureStore.get(TOKEN_KEY)).toBe('stored-token');

      await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

      expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    },
  );

  it('shows a server failure in Spanish without signing out', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    fetchMock.mockResolvedValueOnce(
      graphqlErrorResponse('INTERNAL_SERVER_ERROR'),
    );

    await render(<App />);

    expect(
      await screen.findByText(
        'Ocurrió un error en el servidor. Inténtalo más tarde.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Technical message')).toBeNull();
    expect(secureStore.get(TOKEN_KEY)).toBe('stored-token');
  });
});
