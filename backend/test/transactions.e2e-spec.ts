import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { REDIS_CLIENT } from '../src/redis/redis.constants';
import { createE2eApp, E2eApp, resetState } from './support/e2e-app';
import {
  GraphqlBody,
  GraphqlError,
  graphqlRequest,
  registerUser,
} from './support/graphql';
import { createAccount } from './support/ledger';

const CREATE_TRANSACTION = `mutation CreateTransaction($input: CreateTransactionInput!) {
  createTransaction(input: $input) {
    id accountId type amount balanceAfter description createdAt
  }
}`;
const ACCOUNT_BALANCE = `query AccountBalance($id: ID!) {
  accountBalance(id: $id) { balance }
}`;

interface TransactionData {
  id: string;
  accountId: string;
  type: string;
  amount: string;
  balanceAfter: string;
  description: string | null;
  createdAt: string;
}

interface LedgerRow {
  type: string;
  amount: string;
  balance_after: string;
}

type TransactionBody = GraphqlBody<{ createTransaction: TransactionData }>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('Transactions (e2e)', () => {
  let app: E2eApp;
  let dataSource: DataSource;
  let ana: string;
  let luis: string;
  let accountId: string;

  const graphql = (
    query: string,
    token?: string,
    variables?: Record<string, unknown>,
  ) => graphqlRequest(app, query, { token, variables });

  const send = (
    token: string | undefined,
    input: Record<string, unknown>,
  ): Promise<TransactionBody> =>
    graphql(CREATE_TRANSACTION, token, {
      input: {
        accountId,
        type: 'CREDIT',
        amount: '100.00',
        idempotencyKey: randomUUID(),
        ...input,
      },
    }).then((response) => response.body as TransactionBody);

  const record = async (
    input: Record<string, unknown>,
    token = ana,
  ): Promise<TransactionData> => {
    const body = await send(token, input);
    expect(body.errors).toBeUndefined();
    return body.data!.createTransaction;
  };

  const expectError = async (
    code: string,
    input: Record<string, unknown>,
    token: string | null = ana,
  ): Promise<GraphqlError> => {
    const body = await send(token ?? undefined, input);
    // Requests rejected before execution (variable coercion) carry no data key at all.
    expect(body.data ?? null).toBeNull();
    expect(body.errors).toHaveLength(1);
    expect(body.errors![0].extensions.code).toBe(code);
    return body.errors![0];
  };

  const balanceOf = async (id: string, token = ana): Promise<string> => {
    const response = await graphql(ACCOUNT_BALANCE, token, { id }).expect(200);
    return (
      response.body as GraphqlBody<{ accountBalance: { balance: string } }>
    ).data!.accountBalance.balance;
  };

  const ledgerOf = (id: string): Promise<LedgerRow[]> =>
    dataSource.query(
      `SELECT type, amount, balance_after FROM transactions
       WHERE account_id = $1 ORDER BY created_at, id`,
      [id],
    );

  beforeAll(async () => {
    app = await createE2eApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await resetState(app);
    ana = (await registerUser(app, 'ana@example.com')).accessToken;
    luis = (await registerUser(app, 'luis@example.com', 'Luis Gómez'))
      .accessToken;
    accountId = await createAccount(app, ana);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('credits and debits', () => {
    it('records a credit and raises the balance', async () => {
      const credit = await record({
        type: 'CREDIT',
        amount: '1000',
        description: '  Salary  ',
      });

      expect(credit).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
        accountId,
        type: 'CREDIT',
        amount: '1000.00',
        balanceAfter: '1000.00',
        description: 'Salary',
        createdAt: expect.stringMatching(ISO_DATE) as string,
      });
      expect(await balanceOf(accountId)).toBe('1000.00');
    });

    it('records a debit and keeps the account balance equal to the last balanceAfter', async () => {
      await record({ amount: '1000.00' });

      const debit = await record({ type: 'DEBIT', amount: '250.50' });

      expect(debit).toMatchObject({
        amount: '250.50',
        balanceAfter: '749.50',
        description: null,
      });
      expect(await balanceOf(accountId)).toBe('749.50');
      expect(await ledgerOf(accountId)).toEqual([
        { type: 'CREDIT', amount: '100000', balance_after: '100000' },
        { type: 'DEBIT', amount: '25050', balance_after: '74950' },
      ]);
    });

    it('allows a debit of the whole balance', async () => {
      await record({ amount: '20.00' });

      const debit = await record({ type: 'DEBIT', amount: '20.00' });

      expect(debit.balanceAfter).toBe('0.00');
    });

    it('rejects a debit above the balance and leaves everything intact', async () => {
      await record({ amount: '749.50' });

      const error = await expectError('INSUFFICIENT_FUNDS', {
        type: 'DEBIT',
        amount: '5000.00',
      });

      expect(error.message).toBe('Insufficient funds');
      expect(await balanceOf(accountId)).toBe('749.50');
      expect(await ledgerOf(accountId)).toHaveLength(1);
    });

    it('invalidates the cached balance summary of the account', async () => {
      const redis = app.get<Redis>(REDIS_CLIENT);
      await redis.set(`balance-summary:${accountId}`, '{}');

      await record({});

      expect(await redis.exists(`balance-summary:${accountId}`)).toBe(0);
    });
  });

  describe('idempotency', () => {
    it('returns the original transaction for a retry with the same data', async () => {
      const input = { amount: '75.00', idempotencyKey: randomUUID() };
      const original = await record(input);

      const retried = await record({ ...input, amount: '75' });

      expect(retried).toEqual(original);
      expect(await balanceOf(accountId)).toBe('75.00');
      expect(await ledgerOf(accountId)).toHaveLength(1);
    });

    it.each([
      ['amount', { amount: '80.00' }],
      ['type', { type: 'DEBIT' }],
      ['description', { description: 'Rent' }],
    ])(
      'answers CONFLICT when the key is reused with a different %s',
      async (_field, change) => {
        const input = { amount: '75.00', idempotencyKey: randomUUID() };
        await record(input);

        const error = await expectError('CONFLICT', { ...input, ...change });

        expect(error.message).toBe(
          'Idempotency key was already used with different data',
        );
        expect(await balanceOf(accountId)).toBe('75.00');
        expect(await ledgerOf(accountId)).toHaveLength(1);
      },
    );

    it('scopes the key to the account', async () => {
      const otherAccount = await createAccount(app, ana);
      const idempotencyKey = randomUUID();
      await record({ idempotencyKey });

      await record({ idempotencyKey, accountId: otherAccount });

      expect(await balanceOf(accountId)).toBe('100.00');
      expect(await balanceOf(otherAccount)).toBe('100.00');
    });

    it('records concurrent identical requests only once', async () => {
      const input = { amount: '10.00', idempotencyKey: randomUUID() };

      const bodies = await Promise.all(
        Array.from({ length: 5 }, () => send(ana, input)),
      );

      const ids = new Set(bodies.map((b) => b.data?.createTransaction.id));
      expect(bodies.every((b) => b.errors === undefined)).toBe(true);
      expect(ids.size).toBe(1);
      expect(await balanceOf(accountId)).toBe('10.00');
      expect(await ledgerOf(accountId)).toHaveLength(1);
    });
  });

  describe('validation', () => {
    it.each([
      ['0', 'amount must be greater than 0.00'],
      ['0.00', 'amount must be greater than 0.00'],
      [
        '-5',
        'amount must be a decimal string with up to 2 decimals, e.g. "1500.00"',
      ],
      [
        '1.234',
        'amount must be a decimal string with up to 2 decimals, e.g. "1500.00"',
      ],
      [
        'abc',
        'amount must be a decimal string with up to 2 decimals, e.g. "1500.00"',
      ],
      [
        '1e3',
        'amount must be a decimal string with up to 2 decimals, e.g. "1500.00"',
      ],
      ['1000000000.01', 'amount must not exceed 1000000000.00'],
    ])('rejects the amount %p', async (amount, message) => {
      const error = await expectError('BAD_USER_INPUT', { amount });

      expect(error.extensions.details).toEqual([
        { field: 'amount', messages: [message] },
      ]);
      expect(await ledgerOf(accountId)).toEqual([]);
    });

    it.each([
      ['a malformed account id', { accountId: 'abc' }, 'accountId'],
      [
        'a malformed idempotency key',
        { idempotencyKey: '123' },
        'idempotencyKey',
      ],
      ['an amount over 21 characters', { amount: '1'.repeat(22) }, 'amount'],
      ['a blank description', { description: '   ' }, 'description'],
      [
        'a description over 140 characters',
        { description: 'a'.repeat(141) },
        'description',
      ],
    ])('rejects %s with field details', async (_case, input, field) => {
      const error = await expectError('BAD_USER_INPUT', input);

      expect(error.extensions.details).toEqual([
        expect.objectContaining({ field }),
      ]);
      expect(await ledgerOf(accountId)).toEqual([]);
    });

    it.each([
      ['an unknown type', { type: 'TRANSFER' }],
      ['a field outside the contract', { balanceAfter: '1.00' }],
      ['a numeric amount', { amount: 100 }],
    ])('rejects %s', async (_case, input) => {
      await expectError('BAD_USER_INPUT', input);
      expect(await ledgerOf(accountId)).toEqual([]);
    });

    it.each([
      ['only a null character', '\u0000'],
      ['an inner null character', 'Pago\u0000renta'],
      ['an inner line break', 'Pago\nrenta'],
    ])(
      'rejects a description with %s before reaching the database',
      async (_case, description) => {
        const error = await expectError('BAD_USER_INPUT', { description });

        expect(error.extensions.details).toEqual([
          {
            field: 'description',
            messages: ['description must not contain control characters'],
          },
        ]);
        expect(await ledgerOf(accountId)).toEqual([]);
      },
    );

    it('accepts a description of exactly 140 characters', async () => {
      const description = 'a'.repeat(140);

      expect((await record({ description })).description).toBe(description);
    });
  });

  describe('authorization', () => {
    it('answers NOT_FOUND for an account of another user and leaves it intact', async () => {
      await record({ amount: '50.00' });

      const error = await expectError(
        'NOT_FOUND',
        { type: 'DEBIT', amount: '50.00' },
        luis,
      );

      expect(error.message).toBe('Account not found');
      expect(await balanceOf(accountId)).toBe('50.00');
      expect(await ledgerOf(accountId)).toHaveLength(1);
    });

    it('answers exactly the same for an account that does not exist', async () => {
      const [foreign, missing] = await Promise.all([
        send(luis, {}),
        send(luis, { accountId: randomUUID() }),
      ]);

      expect(missing).toEqual(foreign);
    });

    it('requires a token', async () => {
      await expectError('UNAUTHENTICATED', {}, null);
      expect(await ledgerOf(accountId)).toEqual([]);
    });
  });

  describe('concurrency', () => {
    it('serializes concurrent debits so the balance never goes below zero', async () => {
      await record({ amount: '100.00' });

      const bodies = await Promise.all(
        Array.from({ length: 10 }, () =>
          send(ana, { type: 'DEBIT', amount: '20.00' }),
        ),
      );
      const codes = bodies.map((b) => b.errors?.[0].extensions.code ?? 'OK');

      expect(codes.filter((c) => c === 'OK')).toHaveLength(5);
      expect(codes.filter((c) => c === 'INSUFFICIENT_FUNDS')).toHaveLength(5);
      expect(await balanceOf(accountId)).toBe('0.00');
      expect(await ledgerOf(accountId)).toEqual([
        { type: 'CREDIT', amount: '10000', balance_after: '10000' },
        ...['8000', '6000', '4000', '2000', '0'].map((balance) => ({
          type: 'DEBIT',
          amount: '2000',
          balance_after: balance,
        })),
      ]);
    });

    it('answers CONFLICT "Account is busy" when the account stays locked past lock_timeout', async () => {
      const holder = dataSource.createQueryRunner();
      await holder.connect();
      await holder.startTransaction();
      const idempotencyKey = randomUUID();
      try {
        await holder.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [
          accountId,
        ]);

        const error = await expectError('CONFLICT', { idempotencyKey });

        expect(error.message).toBe('Account is busy, retry the request');
      } finally {
        await holder.rollbackTransaction();
        await holder.release();
      }

      await record({ idempotencyKey });
      expect(await ledgerOf(accountId)).toHaveLength(1);
    }, 15_000);
  });

  describe('ledger integrity', () => {
    it.each([
      ['UPDATE', 'UPDATE transactions SET amount = 1'],
      ['DELETE', 'DELETE FROM transactions'],
    ])('refuses %s on recorded transactions', async (_statement, sql) => {
      await record({});

      await expect(dataSource.query(sql)).rejects.toThrow(
        'transactions are append-only',
      );
      expect(await ledgerOf(accountId)).toHaveLength(1);
    });

    it('never exposes stack traces or SQL in errors', async () => {
      const bodies = await Promise.all([
        send(ana, { amount: "1'; DROP TABLE transactions; --" }),
        send(ana, { type: 'DEBIT', amount: '1.00' }),
        send(luis, {}),
      ]);

      for (const body of bodies) {
        expect(JSON.stringify(body)).not.toMatch(
          /stacktrace|node_modules|at \w+ \(|SELECT|INSERT|relation "/i,
        );
      }
    });
  });
});
