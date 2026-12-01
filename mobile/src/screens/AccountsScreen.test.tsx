import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  accountDto,
  summaryDto,
  transactionDto,
  transactionPage,
} from '../../test/accounts';
import { renderMainStack } from '../../test/apollo';
import { secureStore } from '../../test/secure-store';
import { ApiError } from '../api/errors';
import {
  ACCOUNT_QUERY,
  ACCOUNTS_QUERY,
  BALANCE_SUMMARY_QUERY,
} from '../api/operations/accounts';
import { ME_QUERY } from '../api/operations/me';
import { TRANSACTIONS_QUERY } from '../api/operations/transactions';
import { TOKEN_KEY } from '../api/token-storage';
import { formatDate } from '../utils/format-date';

const me = {
  request: { query: ME_QUERY },
  result: {
    data: {
      me: {
        __typename: 'User',
        id: 'u1',
        email: 'ana@example.com',
        fullName: 'Ana Pérez',
      },
    },
  },
};

const accounts = (list: unknown[]) => ({
  request: { query: ACCOUNTS_QUERY },
  result: { data: { accounts: list } },
});

describe('AccountsScreen', () => {
  it('shows a loading state, then greets the user and lists the accounts', async () => {
    // A short delay keeps the loading state observable however fast the run.
    await renderMainStack([
      me,
      { ...accounts([accountDto({ balance: '1500.00' })]), delay: 50 },
    ]);

    expect(screen.getByLabelText('Cargando')).toBeOnTheScreen();
    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(screen.getByText('RD$1,500.00')).toBeOnTheScreen();
    expect(screen.getByText('Ahorros')).toBeOnTheScreen();
  });

  it('shows the empty state with the action to open an account', async () => {
    await renderMainStack([me, accounts([])]);

    expect(await screen.findByText('Aún no tienes cuentas')).toBeOnTheScreen();
    expect(
      screen.getByText('Abre la primera con «Nueva cuenta».'),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Nueva cuenta' }),
    ).toBeOnTheScreen();
  });

  it('explains a failure and loads again with Reintentar', async () => {
    await renderMainStack([
      me,
      {
        request: { query: ACCOUNTS_QUERY },
        error: new ApiError('NETWORK_ERROR'),
      },
      accounts([accountDto()]),
    ]);

    expect(
      await screen.findByText(
        'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('RD$0.00')).toBeOnTheScreen();
  });

  it('opens the detail of an account with its summary', async () => {
    const account = accountDto({ balance: '60.00' });
    await renderMainStack([
      me,
      accounts([account]),
      {
        request: { query: ACCOUNT_QUERY, variables: { id: account.id } },
        result: { data: { account } },
      },
      {
        request: {
          query: BALANCE_SUMMARY_QUERY,
          variables: { accountId: account.id },
        },
        result: {
          data: {
            balanceSummary: summaryDto({
              currentBalance: '60.00',
              totalCredits: '100.00',
              totalDebits: '40.00',
              transactionCount: 2,
            }),
          },
        },
      },
      {
        request: {
          query: TRANSACTIONS_QUERY,
          variables: { accountId: account.id, first: 20 },
        },
        result: {
          data: {
            transactions: transactionPage([
              transactionDto({
                id: 't2',
                type: 'DEBIT',
                amount: '40.00',
                balanceAfter: '60.00',
              }),
              transactionDto({
                id: 't1',
                amount: '100.00',
                balanceAfter: '100.00',
              }),
            ]),
          },
        },
      },
    ]);

    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Cuenta Ahorros 4123456789, DOP, saldo RD$60.00',
      }),
    );

    expect(
      await screen.findByLabelText('Total de créditos: RD$100.00'),
    ).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(
        /^Débito de RD\$40\.00, .*, saldo RD\$60\.00$/,
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        `Abierta el: ${formatDate(new Date(account.createdAt))}`,
      ),
    ).toBeOnTheScreen();
  });

  it('signs out from the header', async () => {
    secureStore.set(TOKEN_KEY, 'token-123');
    await renderMainStack([me, accounts([])]);

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Cerrar sesión' }),
    );

    await waitFor(() => expect(secureStore.has(TOKEN_KEY)).toBe(false));
  });
});
