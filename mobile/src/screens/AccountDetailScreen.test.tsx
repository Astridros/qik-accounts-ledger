import { fireEvent, screen } from '@testing-library/react-native';
import { accountDto, summaryDto } from '../../test/accounts';
import { Mocks, renderMainStack } from '../../test/apollo';
import {
  ACCOUNT_QUERY,
  BALANCE_SUMMARY_QUERY,
} from '../api/operations/accounts';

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
};

// Opened directly, as from a deep link: nothing about the account is cached.
const openDetail = (mocks: Mocks) =>
  renderMainStack(mocks, {
    name: 'AccountDetail',
    params: { accountId: ACCOUNT.id },
  });

describe('AccountDetailScreen', () => {
  it('loads the account and its summary', async () => {
    await openDetail([
      accountAnswer(found.account),
      summaryAnswer(found.summary),
    ]);

    expect(screen.getByLabelText('Cargando')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Tipo: Corriente')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Moneda: Dólares estadounidenses (USD)'),
    ).toBeOnTheScreen();
    expect(
      await screen.findByLabelText('Total de débitos: US$40.00'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo actual: US$60.00')).toBeOnTheScreen();
    expect(screen.getAllByText('US$60.00')).toHaveLength(2);
  });

  it('explains an account that does not exist or is not yours, and retries', async () => {
    await openDetail([
      accountAnswer(notFound),
      summaryAnswer(notFound),
      accountAnswer(found.account),
      summaryAnswer(found.summary),
    ]);

    expect(
      await screen.findByText('No encontramos esta cuenta.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByLabelText('Movimientos: 2')).toBeOnTheScreen();
  });

  it('keeps the account on screen when only the summary fails', async () => {
    await openDetail([accountAnswer(found.account), summaryAnswer(notFound)]);

    expect(await screen.findByText('US$60.00')).toBeOnTheScreen();
    expect(
      await screen.findByText('No encontramos esta cuenta.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Resumen no disponible.')).toBeOnTheScreen();
  });
});
