import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { App } from '../../src/App';
import { TOKEN_KEY } from '../../src/api/token-storage';
import {
  accountDto,
  summaryDto,
  transactionDto,
  transactionPage,
} from '../accounts';
import {
  bodiesTo,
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

const ACCOUNT = accountDto({ balance: '0.00' });
const CARD = 'Cuenta Ahorros 4123456789, DOP, saldo RD$0.00';
const ROW = /^(Crédito|Débito) de /;

const tx = (id: string, minute: number, overrides: object = {}) =>
  transactionDto({
    id,
    createdAt: `2026-11-30T15:${String(minute).padStart(2, '0')}:00.000Z`,
    ...overrides,
  });

const accounts = (balance = '0.00') =>
  graphqlData({ accounts: [{ ...ACCOUNT, balance }] });
const account = (balance = '0.00') =>
  graphqlData({ account: { ...ACCOUNT, balance } });
const summary = (overrides: object = {}) =>
  graphqlData({ balanceSummary: summaryDto(overrides) });
const movements = (
  items: ReturnType<typeof transactionDto>[],
  cursor: string | null = null,
) => graphqlData({ transactions: transactionPage(items, cursor) });

type Variables = { filter?: Record<string, string>; after?: string };
const transactionsVariables = () =>
  bodiesTo('Transactions').map(
    (body) => (body as { variables: Variables }).variables,
  );
const sentKeys = () =>
  bodiesTo('CreateTransaction').map(
    (body) =>
      (body as { variables: { input: { idempotencyKey: string } } }).variables
        .input.idempotencyKey,
  );

async function openAccount() {
  await render(<App />);
  await fireEvent.press(await screen.findByRole('button', { name: CARD }));
  await screen.findByLabelText('Número: 4123456789');
}

async function record(type: 'Crédito' | 'Débito', amount: string, note = '') {
  await fireEvent.press(
    screen.getByRole('button', { name: 'Nueva transacción' }),
  );
  await fireEvent.press(await screen.findByRole('radio', { name: type }));
  await fireEvent.changeText(screen.getByLabelText('Monto'), amount);
  await fireEvent.changeText(
    screen.getByLabelText('Descripción (opcional)'),
    note,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));
}

describe('Transactions', () => {
  beforeEach(() => {
    installFetchMock();
    secureStore.set(TOKEN_KEY, 'stored-token');
  });

  it('records a credit and shows the new balance, summary and movement without reloading the account list', async () => {
    const credit = tx('t1', 45, {
      amount: '1000.00',
      balanceAfter: '1000.00',
      description: 'Depósito',
    });
    mockApi({
      Me: () => meResponse(),
      Accounts: () => accounts(),
      Account: [() => account(), () => account('1000.00')],
      BalanceSummary: [
        () => summary(),
        () =>
          summary({
            currentBalance: '1000.00',
            totalCredits: '1000.00',
            transactionCount: 1,
          }),
      ],
      Transactions: [() => movements([]), () => movements([credit])],
      CreateTransaction: () => graphqlData({ createTransaction: credit }),
    });

    await openAccount();
    expect(
      await screen.findByText('Aún no hay movimientos.'),
    ).toBeOnTheScreen();

    await record('Crédito', '1000', 'Depósito');

    expect(
      await screen.findByLabelText('Saldo actual: RD$1,000.00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Total de créditos: RD$1,000.00'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Movimientos: 1')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        /^Crédito de RD\$1,000\.00, Depósito, .*, saldo RD\$1,000\.00$/,
      ),
    ).toBeOnTheScreen();
    expect(lastBodyTo('CreateTransaction')).toMatchObject({
      variables: {
        input: { type: 'CREDIT', amount: '1000.00', description: 'Depósito' },
      },
    });

    // Only what the transaction changed was asked again; the list of accounts
    // got the new balance through the normalized account.
    expect(callsTo('Account')).toBe(2);
    expect(callsTo('BalanceSummary')).toBe(2);
    expect(callsTo('Transactions')).toBe(2);
    expect(callsTo('Accounts')).toBe(1);
    expect(
      screen.getByLabelText(
        'Cuenta Ahorros 4123456789, DOP, saldo RD$1,000.00',
        {
          includeHiddenElements: true,
        },
      ),
    ).toBeTruthy();
  });

  it('refuses a debit above the balance in Spanish and changes nothing', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: () => accounts('100.00'),
      Account: () => account('100.00'),
      BalanceSummary: () => summary({ currentBalance: '100.00' }),
      Transactions: () => movements([]),
      CreateTransaction: () => graphqlErrorResponse('INSUFFICIENT_FUNDS'),
    });
    await render(<App />);
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Cuenta Ahorros 4123456789, DOP, saldo RD$100.00',
      }),
    );

    await record('Débito', '500');

    expect(
      await screen.findByText('Saldo insuficiente para este débito.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeEnabled();
    expect(callsTo('Account')).toBe(1);
    expect(callsTo('BalanceSummary')).toBe(1);
    expect(callsTo('Transactions')).toBe(1);
  });

  it('retries after a network error with the same idempotency key', async () => {
    const credit = tx('t1', 45, { amount: '50.00', balanceAfter: '50.00' });
    mockApi({
      Me: () => meResponse(),
      Accounts: () => accounts(),
      Account: () => account(),
      BalanceSummary: () => summary(),
      Transactions: () => movements([]),
      CreateTransaction: [
        networkFailure,
        () => graphqlData({ createTransaction: credit }),
      ],
    });
    await openAccount();

    await record('Crédito', '50');
    expect(
      await screen.findByText(
        'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));

    expect(
      await screen.findByRole('button', { name: 'Nueva transacción' }),
    ).toBeOnTheScreen();
    const [first, retry] = sentKeys();
    expect(sentKeys()).toHaveLength(2);
    expect(retry).toBe(first);
  });

  it('loads the next page of movements without repeating any', async () => {
    mockApi({
      Me: () => meResponse(),
      Accounts: () => accounts(),
      Account: () => account(),
      BalanceSummary: () => summary(),
      Transactions: [
        () => movements([tx('t5', 5), tx('t4', 4), tx('t3', 3)], 'c3'),
        () => movements([tx('t2', 2), tx('t1', 1)]),
      ],
    });
    await openAccount();
    await waitFor(() => expect(screen.getAllByLabelText(ROW)).toHaveLength(3));

    await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

    await waitFor(() => expect(screen.getAllByLabelText(ROW)).toHaveLength(5));
    const dates = screen
      .getAllByLabelText(ROW)
      .map((row) => String(row.props.accessibilityLabel));
    expect(new Set(dates).size).toBe(5);
    expect(transactionsVariables().map((v) => v.after)).toEqual([
      undefined,
      'c3',
    ]);

    // Nothing left: reaching the end again asks for nothing.
    await fireEvent(screen.getByTestId('transaction-list'), 'endReached');
    expect(callsTo('Transactions')).toBe(2);
  });

  it('restarts the list on every filter and returns to the unfiltered one', async () => {
    const credit = tx('t2', 2, { amount: '100.00', balanceAfter: '100.00' });
    const debit = tx('t1', 1, {
      type: 'DEBIT',
      amount: '40.00',
      balanceAfter: '60.00',
    });
    mockApi({
      Me: () => meResponse(),
      Accounts: () => accounts(),
      Account: () => account(),
      BalanceSummary: () => summary(),
      Transactions: [
        () => movements([credit, debit], 'c1'),
        () => movements([debit]),
        () => movements([]),
        () => movements([credit, debit], 'c1'),
      ],
    });
    await openAccount();
    await waitFor(() => expect(screen.getAllByLabelText(ROW)).toHaveLength(2));

    await fireEvent.press(screen.getByRole('radio', { name: 'Débitos' }));
    await waitFor(() => expect(screen.getAllByLabelText(ROW)).toHaveLength(1));
    expect(screen.getByLabelText(/^Débito de RD\$40\.00/)).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Desde: Cualquier fecha' }),
    );
    await fireEvent(
      screen.getByTestId('date-picker'),
      'change',
      { type: 'set' },
      new Date(2026, 10, 30),
    );
    expect(
      await screen.findByText('No hay movimientos con estos filtros.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Todos' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(screen.getAllByLabelText(ROW)).toHaveLength(2));

    const sent = transactionsVariables();
    // Every filter starts at the first page; no null fields; no filter at all
    // once every filter is removed.
    expect(sent.every((variables) => variables.after === undefined)).toBe(true);
    expect(sent[1]?.filter).toEqual({ type: 'DEBIT' });
    expect(sent[2]?.filter).toEqual({
      type: 'DEBIT',
      from: expect.stringMatching(
        /^2026-11-30T00:00:00\.000[+-]\d{2}:\d{2}$/,
      ) as string,
    });
    expect(sent.at(-1)).not.toHaveProperty('filter');
  });
});
