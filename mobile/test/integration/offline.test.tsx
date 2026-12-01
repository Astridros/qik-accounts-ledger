import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { App } from '../../src/App';
import { createAppCache } from '../../src/api/apollo-cache';
import { CACHE_STORAGE_KEY } from '../../src/api/cache-persistence';
import { ACCOUNTS_QUERY } from '../../src/api/operations/accounts';
import { ME_QUERY } from '../../src/api/operations/me';
import { TOKEN_KEY } from '../../src/api/token-storage';
import { accountDto, summaryDto, transactionPage } from '../accounts';
import {
  AUTH_RESPONSE,
  callsTo,
  graphqlData,
  graphqlErrorResponse,
  installFetchMock,
  jsonResponse,
  meResponse,
  mockApi,
  networkFailure,
} from '../fetch';
import { setConnection } from '../netinfo';
import { secureStore } from '../secure-store';

const OFFLINE_NOTICE =
  'Sin conexión. Estás viendo los últimos datos guardados.';
const WRITE_BLOCKED = 'Necesitas conexión para enviar esta operación.';
const LOGIN_INTRO = 'Ingresa con tu correo y contraseña.';

const ANA_ACCOUNT = accountDto({
  accountNumber: '4123456789',
  balance: '1500.00',
});
const ANA_CARD = 'Cuenta Ahorros 4123456789, DOP, saldo RD$1,500.00';
const LUIS = {
  id: '9d0c8b7a-6f5e-4d3c-8b2a-1f0e9d8c7b6a',
  email: 'luis@example.com',
  fullName: 'Luis Gómez',
};
const LUIS_ACCOUNT = accountDto({
  id: '5e4d3c2b-1a09-4f8e-9d7c-6b5a49382716',
  accountNumber: '7000000001',
  currency: 'USD',
  balance: '20.00',
});

/** Everything the signed-in screens of Ana's account ask for. */
const anaOnline = {
  Me: () => meResponse(),
  Accounts: () => graphqlData({ accounts: [ANA_ACCOUNT] }),
  Account: () => graphqlData({ account: ANA_ACCOUNT }),
  BalanceSummary: () =>
    graphqlData({ balanceSummary: summaryDto({ currentBalance: '1500.00' }) }),
  Transactions: () => graphqlData({ transactions: transactionPage([]) }),
};

/** Every request fails as it does without network. */
const unreachable = Object.fromEntries(
  Object.keys(anaOnline).map((route) => [route, networkFailure]),
);

/** A cache saved by an earlier run of the app, as it lies in AsyncStorage. */
async function seedSavedCache(accounts = [ANA_ACCOUNT]) {
  const cache = createAppCache();
  const me = { __typename: 'User', ...AUTH_RESPONSE.user };
  cache.writeQuery({ query: ME_QUERY, data: { me } });
  cache.writeQuery({ query: ACCOUNTS_QUERY, data: { accounts } });
  await AsyncStorage.setItem(
    CACHE_STORAGE_KEY,
    JSON.stringify(cache.extract()),
  );
}

const savedCache = () => AsyncStorage.getItem(CACHE_STORAGE_KEY);

// Saves wait a 500 ms debounce plus a render cycle; slow under coverage.
const STORAGE_WAIT = { timeout: 3000 };

/** The saved cache is gone and stays gone past any save scheduled before. */
async function expectCacheDeleted() {
  await waitFor(
    async () => expect(await savedCache()).toBeNull(),
    STORAGE_WAIT,
  );
  await new Promise((resolve) => setTimeout(resolve, 700));
  expect(await savedCache()).toBeNull();
}

/** Delays the next deletion of the saved cache until the returned release. */
function holdNextCacheDeletion(): () => void {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const removeItem = AsyncStorage.removeItem;
  jest.spyOn(AsyncStorage, 'removeItem').mockImplementationOnce(async (key) => {
    await held;
    return removeItem(key);
  });
  return release;
}

async function signIn(email: string) {
  await fireEvent.changeText(await screen.findByLabelText('Correo'), email);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'Secreta123');
  await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('Offline', () => {
  beforeEach(installFetchMock);

  it('keeps the last data, blocks writes and refreshes when the network returns', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    mockApi(anaOnline);
    await render(<App />);
    await fireEvent.press(
      await screen.findByRole('button', { name: ANA_CARD }),
    );
    await screen.findByLabelText('Saldo actual: RD$1,500.00');

    mockApi(unreachable);
    await setConnection(false);

    expect(screen.getByRole('alert')).toHaveTextContent(OFFLINE_NOTICE);
    expect(screen.getByLabelText('Número: 4123456789')).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Nueva transacción' }),
    );
    expect(
      await screen.findByRole('button', { name: 'Registrar' }),
    ).toBeDisabled();
    expect(screen.getByText(WRITE_BLOCKED)).toBeOnTheScreen();

    const before = {
      accounts: callsTo('Accounts'),
      summary: callsTo('BalanceSummary'),
      transactions: callsTo('Transactions'),
    };
    mockApi(anaOnline);
    await setConnection(true);

    expect(screen.queryByText(OFFLINE_NOTICE)).toBeNull();
    expect(screen.queryByText(WRITE_BLOCKED)).toBeNull();
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeEnabled();
    await waitFor(() => {
      expect(callsTo('Accounts')).toBeGreaterThan(before.accounts);
      expect(callsTo('BalanceSummary')).toBeGreaterThan(before.summary);
      expect(callsTo('Transactions')).toBeGreaterThan(before.transactions);
    });
  });

  it('blocks opening an account while offline', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    mockApi(anaOnline);
    await render(<App />);
    await screen.findByRole('button', { name: ANA_CARD });

    await setConnection(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Nueva cuenta' }));

    expect(
      await screen.findByRole('button', { name: 'Crear cuenta' }),
    ).toBeDisabled();
    expect(screen.getByText(WRITE_BLOCKED)).toBeOnTheScreen();
  });

  it('opens with the saved session and its last data without network', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    await seedSavedCache();
    await setConnection(false);
    mockApi(unreachable);

    await render(<App />);

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: ANA_CARD })).toBeOnTheScreen();
    expect(screen.getByText(OFFLINE_NOTICE)).toBeOnTheScreen();
    // A network error is not a rejected token: the session stays, and the
    // offline notice is the only explanation on screen.
    expect(secureStore.get(TOKEN_KEY)).toBe('stored-token');
    expect(screen.queryByText(/No pudimos conectar/)).toBeNull();
  });

  it('saves what a later sign-in loaded before its purge ended, so the app reopens with it without network', async () => {
    mockApi({
      '/auth/login': () => jsonResponse(200, AUTH_RESPONSE),
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [ANA_ACCOUNT] }),
    });
    const firstLaunch = await render(<App />);
    await signIn('ana@example.com');
    await screen.findByRole('button', { name: ANA_CARD });
    await fireEvent.press(
      screen.getByRole('button', { name: 'Cerrar sesión' }),
    );
    await screen.findByText(LOGIN_INTRO);

    // A later sign-in of the same launch shows its screens at once, and on a
    // device the purge that starts it can end after they loaded their data.
    const releasePurge = holdNextCacheDeletion();
    await signIn('ana@example.com');
    await screen.findByRole('button', { name: ANA_CARD });
    releasePurge();
    await waitFor(
      async () => expect(await savedCache()).toContain('4123456789'),
      STORAGE_WAIT,
    );
    await firstLaunch.unmount();

    await setConnection(false);
    mockApi(unreachable);
    await render(<App />);

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: ANA_CARD })).toBeOnTheScreen();
    expect(screen.getByText(OFFLINE_NOTICE)).toBeOnTheScreen();
  });

  it('ends the session and deletes the saved cache when the token is rejected', async () => {
    secureStore.set(TOKEN_KEY, 'expired-token');
    await seedSavedCache();
    mockApi({
      Me: () => graphqlErrorResponse('UNAUTHENTICATED'),
      Accounts: () => graphqlErrorResponse('UNAUTHENTICATED'),
    });

    await render(<App />);

    expect(await screen.findByText(LOGIN_INTRO)).toBeOnTheScreen();
    await expectCacheDeleted();
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });

  it('signing out deletes both caches, so the next user sees only their own data', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    mockApi(anaOnline);
    await render(<App />);
    await screen.findByRole('button', { name: ANA_CARD });
    await waitFor(
      async () => expect(await savedCache()).toContain('4123456789'),
      STORAGE_WAIT,
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Cerrar sesión' }),
    );
    await screen.findByText(LOGIN_INTRO);
    await expectCacheDeleted();

    mockApi({
      '/auth/login': () => jsonResponse(200, { ...AUTH_RESPONSE, user: LUIS }),
      Me: () => meResponse(LUIS),
      Accounts: () => graphqlData({ accounts: [LUIS_ACCOUNT] }),
    });
    await signIn('luis@example.com');

    expect(await screen.findByText('Hola, Luis Gómez')).toBeOnTheScreen();
    expect(screen.getByText('US$20.00')).toBeOnTheScreen();
    expect(screen.queryByText('Hola, Ana Pérez')).toBeNull();
    expect(screen.queryByText('4123456789')).toBeNull();
    await waitFor(
      async () => expect(await savedCache()).toContain('7000000001'),
      STORAGE_WAIT,
    );
    expect(await savedCache()).not.toContain('4123456789');
  });

  it('a new sign-in never brings back a cache left on the device', async () => {
    await seedSavedCache();
    mockApi({
      '/auth/login': () => jsonResponse(200, AUTH_RESPONSE),
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [] }),
    });
    await render(<App />);

    await signIn('ana@example.com');

    expect(await screen.findByText('Aún no tienes cuentas')).toBeOnTheScreen();
    expect(screen.queryByText('4123456789')).toBeNull();
  });
});
