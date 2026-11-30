import { fireEvent, render, screen } from '@testing-library/react-native';
import { App } from '../../src/App';
import { TOKEN_KEY } from '../../src/api/token-storage';
import { accountDto } from '../accounts';
import {
  graphqlData,
  graphqlErrorResponse,
  installFetchMock,
  lastHeadersTo,
  meResponse,
  mockApi,
  NETWORK_FAILURES,
} from '../fetch';
import { secureStore } from '../secure-store';

const LOGIN_INTRO = 'Ingresa con tu correo y contraseña.';
const CONNECTION_MESSAGE =
  'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';

describe('Session', () => {
  beforeEach(() => {
    installFetchMock();
    secureStore.set(TOKEN_KEY, 'stored-token');
  });

  it('restores a stored session and loads the accounts with its token', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [accountDto()] }),
    });

    await render(<App />);

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(await screen.findByText('RD$0.00')).toBeOnTheScreen();
    expect(lastHeadersTo('Accounts').authorization).toBe('Bearer stored-token');
  });

  it('returns to login and forgets the token when it has expired', async () => {
    mockApi({
      Me: () => graphqlErrorResponse('UNAUTHENTICATED'),
      Accounts: () => graphqlErrorResponse('UNAUTHENTICATED'),
    });

    await render(<App />);

    expect(await screen.findByText(LOGIN_INTRO)).toBeOnTheScreen();
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });

  it.each(NETWORK_FAILURES)(
    'keeps the session and offers a retry when the backend is down (%s)',
    async (_runtime, failure) => {
      mockApi({
        Me: () => meResponse(),
        Accounts: [
          () => Promise.reject(failure()),
          () => graphqlData({ accounts: [] }),
        ],
      });

      await render(<App />);

      expect(await screen.findByText(CONNECTION_MESSAGE)).toBeOnTheScreen();
      expect(secureStore.get(TOKEN_KEY)).toBe('stored-token');

      await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

      expect(
        await screen.findByText('Aún no tienes cuentas'),
      ).toBeOnTheScreen();
    },
  );

  it('shows a server failure in Spanish without signing out', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: () => graphqlErrorResponse('INTERNAL_SERVER_ERROR'),
    });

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
