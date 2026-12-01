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
import {
  CREATE_TRANSACTION_MUTATION,
  TRANSACTIONS_QUERY,
} from '../api/operations/transactions';

const ACCOUNT = accountDto({ balance: '100.00' });
const DEBIT = transactionDto({
  type: 'DEBIT',
  amount: '40.00',
  balanceAfter: '60.00',
});

const accountAnswer = (balance: string) => ({
  request: { query: ACCOUNT_QUERY, variables: { id: ACCOUNT.id } },
  result: { data: { account: { ...ACCOUNT, balance } } },
});
const summaryAnswer = (overrides: object) => ({
  request: {
    query: BALANCE_SUMMARY_QUERY,
    variables: { accountId: ACCOUNT.id },
  },
  result: { data: { balanceSummary: summaryDto(overrides) } },
});
const movementsAnswer = (items: ReturnType<typeof transactionDto>[]) => ({
  request: {
    query: TRANSACTIONS_QUERY,
    variables: { accountId: ACCOUNT.id, first: 20 },
  },
  result: { data: { transactions: transactionPage(items) } },
});
const createAnswer = (outcome: object) => ({
  request: { query: CREATE_TRANSACTION_MUTATION, variables: () => true },
  ...outcome,
});

/** What the account detail underneath loads before the form is opened. */
const DETAIL_LOADED = [
  accountAnswer('100.00'),
  summaryAnswer({ currentBalance: '100.00', transactionCount: 1 }),
  movementsAnswer([]),
];

// The form is reached from the account detail, which stays underneath.
const openFromDetail = (mocks: Mocks) =>
  renderMainStack(mocks, [
    { name: 'AccountDetail', params: { accountId: ACCOUNT.id } },
    { name: 'NewTransaction', params: { accountId: ACCOUNT.id } },
  ]);

async function sendDebit(amount: string) {
  await fireEvent.press(await screen.findByRole('radio', { name: 'Débito' }));
  await fireEvent.changeText(screen.getByLabelText('Monto'), amount);
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));
}

describe('NewTransactionScreen', () => {
  it('shows the available balance the detail already loaded', async () => {
    await openFromDetail(DETAIL_LOADED);

    expect(
      await screen.findByLabelText('Saldo disponible: RD$100.00'),
    ).toBeOnTheScreen();
  });

  it('explains insufficient funds in Spanish and keeps the form', async () => {
    await openFromDetail([
      ...DETAIL_LOADED,
      createAnswer({
        result: {
          errors: [
            {
              message: 'Insufficient funds',
              extensions: { code: 'INSUFFICIENT_FUNDS' },
            },
          ],
        },
      }),
    ]);
    await screen.findByLabelText('Saldo disponible: RD$100.00');

    await sendDebit('500');

    expect(
      await screen.findByText('Saldo insuficiente para este débito.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Insufficient funds')).toBeNull();
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeEnabled();
    expect(screen.getByLabelText('Monto')).toHaveDisplayValue('500');
  });

  it('records the transaction and returns to the refreshed account', async () => {
    await openFromDetail([
      ...DETAIL_LOADED,
      createAnswer({ result: { data: { createTransaction: DEBIT } } }),
      accountAnswer('60.00'),
      summaryAnswer({ currentBalance: '60.00', transactionCount: 2 }),
      movementsAnswer([DEBIT]),
    ]);
    // As a user would, the form is sent once the account underneath has loaded.
    await screen.findByLabelText('Saldo disponible: RD$100.00');

    await sendDebit('40');

    expect(await screen.findByLabelText('Movimientos: 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo actual: RD$60.00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        /^Débito de RD\$40\.00, Depósito, .*, saldo RD\$60\.00$/,
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Monto')).toBeNull();
  });
});
