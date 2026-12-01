import { fireEvent, screen } from '@testing-library/react-native';
import {
  accountDto,
  summaryDto,
  transactionDto,
  transactionPage,
} from '../../test/accounts';
import { Mocks, renderMainStack } from '../../test/apollo';
import {
  ACCOUNT_QUERY,
  BALANCE_SUMMARY_QUERY,
} from '../api/operations/accounts';
import { TRANSACTIONS_QUERY } from '../api/operations/transactions';

const ACCOUNT = accountDto({
  type: 'CHECKING',
  currency: 'USD',
  balance: '60.00',
});

const accountAnswer = (result: object) => ({
  request: { query: ACCOUNT_QUERY, variables: { id: ACCOUNT.id } },
  result,
});
const summaryAnswer = (result: object) => ({
  request: {
    query: BALANCE_SUMMARY_QUERY,
    variables: { accountId: ACCOUNT.id },
  },
  result,
});
const transactionsAnswer = (result: object, filter?: object) => ({
  request: {
    query: TRANSACTIONS_QUERY,
    variables: { accountId: ACCOUNT.id, first: 20, ...(filter && { filter }) },
  },
  result,
});
const notFound = {
  errors: [{ message: 'Account not found', extensions: { code: 'NOT_FOUND' } }],
};
const found = {
  account: { data: { account: ACCOUNT } },
  summary: {
    data: {
      balanceSummary: summaryDto({
        currency: 'USD',
        currentBalance: '60.00',
        totalCredits: '100.00',
        totalDebits: '40.00',
        transactionCount: 2,
      }),
    },
  },
  transactions: {
    data: {
      transactions: transactionPage([
        transactionDto({
          id: 't2',
          type: 'DEBIT',
          amount: '40.00',
          balanceAfter: '60.00',
          description: null,
          createdAt: '2026-11-30T14:05:00.000Z',
        }),
        transactionDto({
          id: 't1',
          amount: '100.00',
          balanceAfter: '100.00',
          description: 'Nómina',
          createdAt: '2026-11-30T13:00:00.000Z',
        }),
      ]),
    },
  },
  noTransactions: { data: { transactions: transactionPage([]) } },
};

// Opened directly, as from a deep link: nothing about the account is cached.
const openDetail = (mocks: Mocks) =>
  renderMainStack(mocks, {
    name: 'AccountDetail',
    params: { accountId: ACCOUNT.id },
  });

describe('AccountDetailScreen', () => {
  it('shows the account, its summary and its movements newest first', async () => {
    // A short delay keeps the loading state observable however fast the run.
    await openDetail([
      { ...accountAnswer(found.account), delay: 50 },
      summaryAnswer(found.summary),
      transactionsAnswer(found.transactions),
    ]);

    expect(screen.getByLabelText('Cargando')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Tipo: Corriente')).toBeOnTheScreen();
    expect(
      await screen.findByLabelText('Total de débitos: US$40.00'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo actual: US$60.00')).toBeOnTheScreen();

    const rows = await screen.findAllByLabelText(/^(Crédito|Débito) de /);
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      expect.stringMatching(
        /^Débito de US\$40\.00, Sin descripción, .*, saldo US\$60\.00$/,
      ),
      expect.stringMatching(
        /^Crédito de US\$100\.00, Nómina, .*, saldo US\$100\.00$/,
      ),
    ]);
  });

  it('says when the account has no movements yet', async () => {
    await openDetail([
      accountAnswer(found.account),
      summaryAnswer(found.summary),
      transactionsAnswer(found.noTransactions),
    ]);

    expect(
      await screen.findByText('Aún no hay movimientos.'),
    ).toBeOnTheScreen();
  });

  it('says when no movement matches the filters', async () => {
    await openDetail([
      accountAnswer(found.account),
      summaryAnswer(found.summary),
      transactionsAnswer(found.transactions),
      transactionsAnswer(found.noTransactions, { type: 'DEBIT' }),
    ]);
    await screen.findAllByLabelText(/^(Crédito|Débito) de /);

    await fireEvent.press(screen.getByRole('radio', { name: 'Débitos' }));

    expect(
      await screen.findByText('No hay movimientos con estos filtros.'),
    ).toBeOnTheScreen();
  });

  it('explains an account that does not exist or is not yours, and retries', async () => {
    await openDetail([
      accountAnswer(notFound),
      summaryAnswer(notFound),
      transactionsAnswer(notFound),
      accountAnswer(found.account),
      summaryAnswer(found.summary),
      transactionsAnswer(found.transactions),
    ]);

    expect(
      await screen.findByText('No encontramos esta cuenta.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByLabelText('Movimientos: 2')).toBeOnTheScreen();
  });

  it('keeps the account on screen when only the summary fails', async () => {
    await openDetail([
      accountAnswer(found.account),
      summaryAnswer(notFound),
      transactionsAnswer(found.noTransactions),
    ]);

    expect(await screen.findByText('US$60.00')).toBeOnTheScreen();
    expect(
      await screen.findByText('No encontramos esta cuenta.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Resumen no disponible.')).toBeOnTheScreen();
  });

  it('explains failed movements once and offers to load them again', async () => {
    await openDetail([
      accountAnswer(found.account),
      summaryAnswer(found.summary),
      {
        ...transactionsAnswer({}),
        result: undefined,
        error: new TypeError('offline'),
      },
      transactionsAnswer(found.transactions),
    ]);

    expect(
      await screen.findByText('No se pudieron cargar los movimientos.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findAllByLabelText(/^(Crédito|Débito) de /),
    ).toHaveLength(2);
  });
});
