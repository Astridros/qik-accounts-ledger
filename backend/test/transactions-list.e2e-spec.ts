import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { createE2eApp, E2eApp, resetState } from './support/e2e-app';
import {
  GraphqlBody,
  GraphqlError,
  graphqlRequest,
  registerUser,
} from './support/graphql';
import {
  createAccount,
  RecordedTransaction,
  recordTransaction,
} from './support/ledger';

const TRANSACTIONS = `query Transactions($accountId: ID!, $filter: TransactionFilterInput, $first: Int, $after: String) {
  transactions(accountId: $accountId, filter: $filter, first: $first, after: $after) {
    items { id accountId type amount balanceAfter description createdAt }
    pageInfo { hasNextPage endCursor }
  }
}`;

interface Item {
  id: string;
  accountId: string;
  type: 'CREDIT' | 'DEBIT';
  amount: string;
  balanceAfter: string;
  description: string | null;
  createdAt: string;
}

interface Page {
  items: Item[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

interface Variables {
  accountId?: string;
  filter?: Record<string, unknown>;
  first?: number;
  after?: string;
}

type PageBody = GraphqlBody<{ transactions: Page }>;

const toCents = (amount: string): bigint => BigInt(amount.replace('.', ''));

describe('Transactions list (e2e)', () => {
  let app: E2eApp;
  let dataSource: DataSource;
  let ana: string;
  let luis: string;
  let accountId: string;

  const request = async (
    variables: Variables,
    token: string | null = ana,
  ): Promise<PageBody> => {
    const response = await graphqlRequest(app, TRANSACTIONS, {
      token: token ?? undefined,
      variables: { accountId, ...variables },
    });
    return response.body as PageBody;
  };

  const page = async (variables: Variables = {}): Promise<Page> => {
    const body = await request(variables);
    expect(body.errors).toBeUndefined();
    return body.data!.transactions;
  };

  const expectError = async (
    code: string,
    variables: Variables,
    token: string | null = ana,
  ): Promise<GraphqlError> => {
    const body = await request(variables, token);
    expect(body.data ?? null).toBeNull();
    expect(body.errors).toHaveLength(1);
    expect(body.errors![0].extensions.code).toBe(code);
    return body.errors![0];
  };

  /** 25 movements: every third one a debit of 10.00, the rest credits of 100.00. */
  const recordTwentyFive = async (): Promise<RecordedTransaction[]> => {
    const recorded: RecordedTransaction[] = [];
    for (let i = 0; i < 25; i++) {
      const debit = i % 3 === 2;
      recorded.push(
        await recordTransaction(
          app,
          ana,
          accountId,
          debit ? 'DEBIT' : 'CREDIT',
          debit ? '10.00' : '100.00',
        ),
      );
    }
    return recorded;
  };

  const newestFirstIds = async (): Promise<string[]> => {
    const rows: { id: string }[] = await dataSource.query(
      `SELECT id FROM transactions WHERE account_id = $1
       ORDER BY created_at DESC, id DESC`,
      [accountId],
    );
    return rows.map((row) => row.id);
  };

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

  describe('pagination', () => {
    it('pages 25 movements as 20 + 5 without duplicates or gaps', async () => {
      await recordTwentyFive();

      const first = await page({ first: 20 });
      const second = await page({
        first: 20,
        after: first.pageInfo.endCursor!,
      });

      expect(first.items).toHaveLength(20);
      expect(first.pageInfo.hasNextPage).toBe(true);
      expect(second.items).toHaveLength(5);
      expect(second.pageInfo).toEqual({
        hasNextPage: false,
        endCursor: expect.any(String) as string,
      });
      const ids = [...first.items, ...second.items].map((item) => item.id);
      expect(new Set(ids).size).toBe(25);
      expect(ids).toEqual(await newestFirstIds());
    });

    it('returns 20 movements by default', async () => {
      await recordTwentyFive();

      expect((await page()).items).toHaveLength(20);
    });

    it('keeps the next page stable when a movement arrives in between', async () => {
      await recordTwentyFive();
      const before = await newestFirstIds();
      const first = await page({ first: 10 });

      await recordTransaction(app, ana, accountId, 'CREDIT', '1.00');
      const second = await page({
        first: 10,
        after: first.pageInfo.endCursor!,
      });

      expect(second.items.map((item) => item.id)).toEqual(before.slice(10, 20));
    });

    it('answers an empty page without a cursor', async () => {
      expect(await page()).toEqual({
        items: [],
        pageInfo: { hasNextPage: false, endCursor: null },
      });
    });

    it('exposes a coherent balance history from the first movement to the last', async () => {
      await recordTwentyFive();

      const items = (await page({ first: 50 })).items.reverse();

      let balance = 0n;
      for (const item of items) {
        balance +=
          item.type === 'CREDIT' ? toCents(item.amount) : -toCents(item.amount);
        expect(toCents(item.balanceAfter)).toBe(balance);
      }
      expect(items.at(-1)!.balanceAfter).toBe('1620.00');
    });
  });

  describe('filters', () => {
    it('returns only credits or only debits, also across pages', async () => {
      await recordTwentyFive();

      const credits = await page({ filter: { type: 'CREDIT' }, first: 10 });
      const rest = await page({
        filter: { type: 'CREDIT' },
        first: 10,
        after: credits.pageInfo.endCursor!,
      });
      const debits = await page({ filter: { type: 'DEBIT' }, first: 50 });

      expect([...credits.items, ...rest.items]).toHaveLength(17);
      expect(rest.pageInfo.hasNextPage).toBe(false);
      expect(
        [...credits.items, ...rest.items].every((i) => i.type === 'CREDIT'),
      ).toBe(true);
      expect(debits.items).toHaveLength(8);
      expect(debits.items.every((i) => i.type === 'DEBIT')).toBe(true);
    });

    it('returns everything recorded today', async () => {
      await recordTwentyFive();
      const now = Date.now();

      const today = await page({
        filter: {
          from: new Date(now - 3_600_000).toISOString(),
          to: new Date(now + 3_600_000).toISOString(),
        },
        first: 50,
      });

      expect(today.items).toHaveLength(25);
    });

    describe('by date', () => {
      // Ledger rows at fixed instants; INSERT is allowed on the append-only table.
      const ROWS = [
        ['A', '2026-01-14T12:00:00Z', 'CREDIT', 10000, 10000],
        ['B', '2026-01-15T03:30:00Z', 'CREDIT', 5000, 15000],
        ['C', '2026-01-15T04:00:00Z', 'DEBIT', 2000, 13000],
        ['D', '2026-01-15T12:00:00.000500Z', 'CREDIT', 100, 13100],
      ] as const;
      let idOf: Record<string, string>;

      const idsIn = async (filter: Record<string, unknown>) =>
        (await page({ filter, first: 50 })).items.map((item) => item.id);

      beforeEach(async () => {
        idOf = {};
        for (const [name, createdAt, type, amount, balanceAfter] of ROWS) {
          const [row]: { id: string }[] = await dataSource.query(
            `INSERT INTO transactions
               (account_id, type, amount, balance_after, idempotency_key, created_at)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [accountId, type, amount, balanceAfter, randomUUID(), createdAt],
          );
          idOf[name] = row.id;
        }
      });

      it('uses the offset of the bounds, so a local day spans two UTC dates', async () => {
        expect(
          await idsIn({
            from: '2026-01-14T00:00:00.000-04:00',
            to: '2026-01-14T23:59:59.999-04:00',
          }),
        ).toEqual([idOf.B, idOf.A]);
      });

      it('includes movements exactly on from and within the millisecond of to', async () => {
        expect(
          await idsIn({
            from: '2026-01-15T03:30:00.000Z',
            to: '2026-01-15T12:00:00.000Z',
          }),
        ).toEqual([idOf.D, idOf.C, idOf.B]);
        expect(await idsIn({ to: '2026-01-15T11:59:59.999Z' })).toEqual([
          idOf.C,
          idOf.B,
          idOf.A,
        ]);
      });

      it('accepts a single bound and combines it with the type', async () => {
        expect(
          await idsIn({ from: '2026-01-15T00:00:00Z', type: 'CREDIT' }),
        ).toEqual([idOf.D, idOf.B]);
      });

      it('returns nothing for a range without movements', async () => {
        expect(
          await idsIn({
            from: '2025-01-01T00:00:00Z',
            to: '2025-12-31T23:59:59.999Z',
          }),
        ).toEqual([]);
      });
    });
  });

  describe('validation', () => {
    it('rejects from later than to', async () => {
      const error = await expectError('BAD_USER_INPUT', {
        filter: {
          from: '2026-01-15T00:00:00-04:00',
          to: '2026-01-14T00:00:00-04:00',
        },
      });

      expect(error.extensions.details).toEqual([
        { field: 'filter', messages: ['from must not be later than to'] },
      ]);
    });

    it.each([
      ['first 0', { first: 0 }, 'first'],
      ['first 51', { first: 51 }, 'first'],
      ['a malformed account id', { accountId: 'abc' }, 'accountId'],
      ['a cursor that was not issued', { after: 'bm90LWEtY3Vyc29y' }, 'after'],
      ['a cursor over 200 characters', { after: 'a'.repeat(201) }, 'after'],
      [
        'a date without offset',
        { filter: { from: '2026-01-14T00:00:00' } },
        'filter.from',
      ],
      ['a date without time', { filter: { to: '2026-01-14' } }, 'filter.to'],
      [
        'a date that is not one',
        { filter: { from: 'yesterday' } },
        'filter.from',
      ],
    ])('rejects %s with field details', async (_case, variables, field) => {
      const error = await expectError('BAD_USER_INPUT', variables);

      expect(error.extensions.details).toEqual([
        expect.objectContaining({ field }),
      ]);
    });

    it('rejects an unknown transaction type', async () => {
      await expectError('BAD_USER_INPUT', { filter: { type: 'TRANSFER' } });
    });
  });

  describe('authorization', () => {
    it('answers NOT_FOUND for an account of another user, exactly like a missing one', async () => {
      await recordTransaction(app, ana, accountId, 'CREDIT', '10.00');

      const foreign = await request({}, luis);
      const missing = await request({ accountId: randomUUID() }, luis);

      expect(foreign.errors![0]).toMatchObject({
        message: 'Account not found',
        extensions: { code: 'NOT_FOUND' },
      });
      expect(missing).toEqual(foreign);
    });

    it('requires a token', async () => {
      await expectError('UNAUTHENTICATED', {}, null);
    });

    it('never exposes stack traces or SQL in errors', async () => {
      const bodies = await Promise.all([
        request({ after: "x'; SELECT 1; --" }),
        request({ filter: { from: '2026-13-45T99:00:00Z' } }),
        request({}, luis),
      ]);

      for (const body of bodies) {
        expect(body.errors).toHaveLength(1);
        expect(JSON.stringify(body)).not.toMatch(
          /stacktrace|node_modules|at \w+ \(|SELECT|relation "/i,
        );
      }
    });
  });
});
