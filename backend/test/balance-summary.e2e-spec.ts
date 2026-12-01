import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { REDIS_CLIENT } from '../src/redis/redis.constants';
import { createE2eApp, E2eApp, resetState } from './support/e2e-app';
import { GraphqlBody, graphqlRequest, registerUser } from './support/graphql';
import { createAccount, recordTransaction } from './support/ledger';

const BALANCE_SUMMARY = `query BalanceSummary($accountId: ID!) {
  balanceSummary(accountId: $accountId) {
    accountId currency currentBalance totalCredits totalDebits transactionCount
  }
}`;
const ACCOUNT_BALANCE = `query AccountBalance($id: ID!) {
  accountBalance(id: $id) { balance }
}`;

interface Summary {
  accountId: string;
  currency: string;
  currentBalance: string;
  totalCredits: string;
  totalDebits: string;
  transactionCount: number;
}

interface SqlTotals {
  credits: string;
  debits: string;
  count: number;
}

type SummaryBody = GraphqlBody<{ balanceSummary: Summary }>;

const centsToAmount = (cents: string): string =>
  `${cents.slice(0, -2) || '0'}.${cents.slice(-2).padStart(2, '0')}`;

describe('Balance summary (e2e)', () => {
  let app: E2eApp;
  let dataSource: DataSource;
  let redis: Redis;
  let ana: string;
  let luis: string;
  let accountId: string;
  let key: string;

  const request = async (
    token: string | null = ana,
    id = accountId,
  ): Promise<SummaryBody> => {
    const response = await graphqlRequest(app, BALANCE_SUMMARY, {
      token: token ?? undefined,
      variables: { accountId: id },
    });
    return response.body as SummaryBody;
  };

  const summary = async (): Promise<Summary> => {
    const body = await request();
    expect(body.errors).toBeUndefined();
    return body.data!.balanceSummary;
  };

  const record = (type: 'CREDIT' | 'DEBIT', amount: string) =>
    recordTransaction(app, ana, accountId, type, amount);

  const sqlTotals = async (): Promise<SqlTotals> => {
    const [row]: { credits: string; debits: string; count: string }[] =
      await dataSource.query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE type = 'CREDIT'), 0)::text AS credits,
           COALESCE(SUM(amount) FILTER (WHERE type = 'DEBIT'), 0)::text AS debits,
           COUNT(*)::text AS count
         FROM transactions WHERE account_id = $1`,
        [accountId],
      );
    return { credits: row.credits, debits: row.debits, count: +row.count };
  };

  const accountBalance = async (): Promise<string> => {
    const response = await graphqlRequest(app, ACCOUNT_BALANCE, {
      token: ana,
      variables: { id: accountId },
    }).expect(200);
    return (
      response.body as GraphqlBody<{ accountBalance: { balance: string } }>
    ).data!.accountBalance.balance;
  };

  beforeAll(async () => {
    app = await createE2eApp();
    dataSource = app.get(DataSource);
    redis = app.get<Redis>(REDIS_CLIENT);
  });

  beforeEach(async () => {
    await resetState(app);
    ana = (await registerUser(app, 'ana@example.com')).accessToken;
    luis = (await registerUser(app, 'luis@example.com', 'Luis Gómez'))
      .accessToken;
    accountId = await createAccount(app, ana, 'USD');
    key = `balance-summary:${accountId}`;
  });

  afterAll(async () => {
    await app.close();
  });

  it('matches the totals summed directly in the database and the account balance', async () => {
    await record('CREDIT', '1500.00');
    await record('DEBIT', '250.75');
    await record('CREDIT', '0.99');
    await record('DEBIT', '100.00');

    const result = await summary();
    const totals = await sqlTotals();

    expect(result).toEqual({
      accountId,
      currency: 'USD',
      currentBalance: '1150.24',
      totalCredits: centsToAmount(totals.credits),
      totalDebits: centsToAmount(totals.debits),
      transactionCount: totals.count,
    });
    expect(result).toMatchObject({
      totalCredits: '1500.99',
      totalDebits: '350.75',
      transactionCount: 4,
    });
    expect(result.currentBalance).toBe(await accountBalance());
  });

  it('reports lifetime totals above the BIGINT maximum instead of failing', async () => {
    // A credit and debit of the maximum and then 1.00, inserted directly because
    // the configured cap of a single transaction is far below the maximum.
    const max = '9223372036854775807';
    for (const [type, amount, balanceAfter] of [
      ['CREDIT', max, max],
      ['DEBIT', max, '0'],
      ['CREDIT', '100', '100'],
    ]) {
      await dataSource.query(
        `INSERT INTO transactions (account_id, type, amount, balance_after, idempotency_key)
         VALUES ($1, $2, $3, $4, $5)`,
        [accountId, type, amount, balanceAfter, randomUUID()],
      );
    }
    await dataSource.query('UPDATE accounts SET balance = 100 WHERE id = $1', [
      accountId,
    ]);

    const expected = {
      currentBalance: '1.00',
      totalCredits: '92233720368547759.07',
      totalDebits: '92233720368547758.07',
      transactionCount: 3,
    };
    expect(await summary()).toMatchObject(expected);
    expect(await summary()).toMatchObject(expected);
    expect(await accountBalance()).toBe('1.00');
  });

  it('answers zeros for an account without transactions', async () => {
    expect(await summary()).toMatchObject({
      currentBalance: '0.00',
      totalCredits: '0.00',
      totalDebits: '0.00',
      transactionCount: 0,
    });
  });

  describe('cache', () => {
    it('stores the summary under balance-summary:<accountId> with the configured TTL', async () => {
      await record('CREDIT', '10.00');
      expect(await redis.exists(key)).toBe(0);

      await summary();

      const ttl = await redis.ttl(key);
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(
        Number(process.env.BALANCE_SUMMARY_CACHE_TTL_SECONDS),
      );
      expect(JSON.parse((await redis.get(key))!)).toMatchObject({
        totalCredits: '1000',
        totalDebits: '0',
        transactionCount: 1,
      });
    });

    it('drops the summary after a new transaction and answers the new totals', async () => {
      await record('CREDIT', '10.00');
      await summary();

      await record('DEBIT', '4.00');

      expect(await redis.exists(key)).toBe(0);
      expect(await summary()).toMatchObject({
        currentBalance: '6.00',
        totalDebits: '4.00',
        transactionCount: 2,
      });
    });

    it('never serves a summary written after the invalidation of a newer transaction', async () => {
      await record('CREDIT', '10.00');
      await summary();
      const stale = (await redis.get(key))!;

      await record('CREDIT', '5.00');
      // What a reader that computed before the commit would write too late.
      await redis.set(key, stale, 'EX', 300);

      expect(await summary()).toMatchObject({
        currentBalance: '15.00',
        transactionCount: 2,
      });
    });

    it('keeps answering from the database while Redis is down, and logs the failures', async () => {
      await record('CREDIT', '42.00');
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      redis.disconnect();
      try {
        expect(await summary()).toMatchObject({
          currentBalance: '42.00',
          transactionCount: 1,
        });
        for (const operation of ['read', 'write']) {
          expect(logError).toHaveBeenCalledWith({
            message: `Balance summary cache ${operation} failed`,
            accountId,
            error: 'Connection is closed.',
          });
        }
      } finally {
        logError.mockRestore();
        await redis.connect();
      }
    });
  });

  describe('authorization', () => {
    it('answers NOT_FOUND for an account of another user, exactly like a missing one', async () => {
      await record('CREDIT', '10.00');

      const foreign = await request(luis);
      const missing = await request(luis, randomUUID());

      expect(foreign).toMatchObject({
        data: null,
        errors: [
          {
            message: 'Account not found',
            extensions: { code: 'NOT_FOUND' },
          },
        ],
      });
      expect(missing).toEqual(foreign);
      expect(await redis.exists(key)).toBe(0);
    });

    it('requires a token', async () => {
      const body = await request(null);

      expect(body.errors![0].extensions.code).toBe('UNAUTHENTICATED');
    });

    it('rejects a malformed account id', async () => {
      const body = await request(ana, 'abc');

      expect(body.errors![0].extensions).toEqual({
        code: 'BAD_USER_INPUT',
        details: [expect.objectContaining({ field: 'accountId' })],
      });
    });
  });
});
