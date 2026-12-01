import { fireEvent, render, screen } from '@testing-library/react-native';
import { App } from '../../src/App';
import { TOKEN_KEY } from '../../src/api/token-storage';
import { accountDto, summaryDto, transactionPage } from '../accounts';
import {
  callsTo,
  graphqlData,
  graphqlErrorResponse,
  installFetchMock,
  lastBodyTo,
  meResponse,
  mockApi,
  networkFailure,
} from '../fetch';
import { secureStore } from '../secure-store';

const NEW_ACCOUNT = accountDto({
  id: '7c1e9b20-3f4d-4a5b-8c6d-0e1f2a3b4c5d',
  accountNumber: '5987654321',
  type: 'SAVINGS',
  currency: 'DOP',
  balance: '0.00',
});

async function createAccount(type: string, currency: string) {
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Nueva cuenta' }),
  );
  await fireEvent.press(await screen.findByRole('radio', { name: type }));
  await fireEvent.press(screen.getByRole('radio', { name: currency }));
  await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
}

describe('Accounts', () => {
  beforeEach(() => {
    installFetchMock();
    secureStore.set(TOKEN_KEY, 'stored-token');
  });

  it('creates the first account, lists it without reloading and opens its summary', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [] }),
      CreateAccount: () => graphqlData({ createAccount: NEW_ACCOUNT }),
      Account: () => graphqlData({ account: NEW_ACCOUNT }),
      Transactions: () => graphqlData({ transactions: transactionPage([]) }),
      BalanceSummary: () =>
        graphqlData({
          balanceSummary: summaryDto({ accountId: NEW_ACCOUNT.id }),
        }),
    });

    await render(<App />);
    expect(await screen.findByText('Aún no tienes cuentas')).toBeOnTheScreen();

    await createAccount('Ahorros', 'Pesos dominicanos (DOP)');

    const card = await screen.findByRole('button', {
      name: 'Cuenta Ahorros 5987654321, DOP, saldo RD$0.00',
    });
    expect(screen.queryByText('Aún no tienes cuentas')).toBeNull();
    expect(lastBodyTo('CreateAccount')).toMatchObject({
      variables: { input: { type: 'SAVINGS', currency: 'DOP' } },
    });
    // The list was updated from the mutation result, not fetched again.
    expect(callsTo('Accounts')).toBe(1);

    await fireEvent.press(card);

    expect(await screen.findByText('Resumen')).toBeOnTheScreen();
    expect(
      await screen.findByLabelText('Saldo actual: RD$0.00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Total de créditos: RD$0.00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Total de débitos: RD$0.00'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Movimientos: 0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Número: 5987654321')).toBeOnTheScreen();
  });

  it('formats every balance in the currency of its account', async () => {
    const usd = accountDto({
      id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      accountNumber: '6111111111',
      type: 'CHECKING',
      currency: 'USD',
      balance: '50.00',
    });
    mockApi({
      Me: () => meResponse(),
      Accounts: () =>
        graphqlData({ accounts: [accountDto({ balance: '1234567.89' }), usd] }),
      Account: () => graphqlData({ account: usd }),
      Transactions: () => graphqlData({ transactions: transactionPage([]) }),
      BalanceSummary: () =>
        graphqlData({
          balanceSummary: summaryDto({
            accountId: usd.id,
            currency: 'USD',
            currentBalance: '50.00',
            totalCredits: '1250.50',
            totalDebits: '1200.50',
            transactionCount: 3,
          }),
        }),
    });

    await render(<App />);

    expect(await screen.findByText('RD$1,234,567.89')).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Cuenta Corriente 6111111111, USD, saldo US$50.00',
      }),
    );
    expect(
      await screen.findByLabelText('Total de créditos: US$1,250.50'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Total de débitos: US$1,200.50'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Movimientos: 3')).toBeOnTheScreen();
  });

  it('explains that the account limit was reached and keeps the form', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [accountDto()] }),
      CreateAccount: () => graphqlErrorResponse('CONFLICT'),
    });

    await render(<App />);
    await createAccount('Corriente', 'Dólares estadounidenses (USD)');

    expect(
      await screen.findByText('Alcanzaste el máximo de cuentas permitidas.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeEnabled();
    expect(screen.queryByText('Technical message')).toBeNull();
  });

  it('explains an account that does not exist or belongs to someone else', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: () => graphqlData({ accounts: [accountDto()] }),
      Account: () => graphqlErrorResponse('NOT_FOUND'),
      Transactions: () => graphqlErrorResponse('NOT_FOUND'),
      BalanceSummary: () => graphqlErrorResponse('NOT_FOUND'),
    });

    await render(<App />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Cuenta Ahorros 4123456789, DOP, saldo RD$0.00',
      }),
    );

    expect(
      await screen.findByText('No encontramos esta cuenta.'),
    ).toBeOnTheScreen();
  });

  it('recovers the list with Reintentar after a connection failure', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: [
        networkFailure,
        () => graphqlData({ accounts: [accountDto()] }),
      ],
    });

    await render(<App />);
    expect(
      await screen.findByText(
        'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('RD$0.00')).toBeOnTheScreen();
  });
});
