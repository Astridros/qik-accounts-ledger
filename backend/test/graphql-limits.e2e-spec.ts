import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { createE2eApp, E2eApp, resetState } from './support/e2e-app';
import { GraphqlBody, graphqlRequest, registerUser } from './support/graphql';
import { createAccount, recordTransaction } from './support/ledger';

// The operations the app sends (mobile/src/api/operations), with their fragments inlined.
const APP_OPERATIONS: [string, string][] = [
  ['Me', 'query Me { me { id email fullName } }'],
  [
    'Accounts',
    'query Accounts { accounts { id accountNumber type currency balance createdAt updatedAt } }',
  ],
  [
    'BalanceSummary',
    `query BalanceSummary($accountId: ID!) {
      balanceSummary(accountId: $accountId) {
        accountId currency currentBalance totalCredits totalDebits transactionCount
      }
    }`,
  ],
  [
    'Transactions',
    `query Transactions($accountId: ID!, $first: Int) {
      transactions(accountId: $accountId, first: $first) {
        items { id accountId type amount balanceAfter description createdAt __typename }
        pageInfo { hasNextPage endCursor __typename }
        __typename
      }
    }`,
  ],
];

const TOO_MANY_ROOT_FIELDS =
  'Operation has 6 root fields; at most 5 are allowed';

function aliases(count: number, field: (index: number) => string): string {
  return Array.from({ length: count }, (_, index) => field(index)).join('\n');
}

describe('GraphQL operation limits (e2e)', () => {
  let app: E2eApp;
  let token: string;
  let accountId: string;

  const transactionPages = (count: number) =>
    aliases(
      count,
      (index) =>
        `page${index}: transactions(accountId: $accountId, first: 50) { items { id } }`,
    );

  const expectRejected = (body: GraphqlBody<unknown>, message: string) => {
    expect(body.data).toBeUndefined();
    expect(body.errors).toEqual([
      expect.objectContaining({
        message,
        extensions: { code: 'BAD_USER_INPUT' },
      }),
    ]);
  };

  beforeAll(async () => {
    app = await createE2eApp();
  });

  beforeEach(async () => {
    await resetState(app);
    token = (await registerUser(app, 'ana@example.com')).accessToken;
    accountId = await createAccount(app, token);
    await recordTransaction(app, token, accountId, 'CREDIT', '100.00');
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(APP_OPERATIONS)(
    'accepts the %s operation of the app',
    async (_name, query) => {
      const response = await graphqlRequest(app, query, {
        token,
        variables: { accountId, first: 20 },
      }).expect(200);

      expect((response.body as GraphqlBody<unknown>).errors).toBeUndefined();
    },
  );

  it('accepts 5 aliased pages in one operation', async () => {
    const response = await graphqlRequest(
      app,
      `query Pages($accountId: ID!) { ${transactionPages(5)} }`,
      { token, variables: { accountId } },
    ).expect(200);

    expect((response.body as GraphqlBody<unknown>).errors).toBeUndefined();
  });

  it('rejects 6 aliased pages of 50 transactions', async () => {
    const response = await graphqlRequest(
      app,
      `query Pages($accountId: ID!) { ${transactionPages(6)} }`,
      { token, variables: { accountId } },
    ).expect(400);

    expectRejected(response.body as GraphqlBody<unknown>, TOO_MANY_ROOT_FIELDS);
  });

  it('rejects aliases hidden in a fragment', async () => {
    const response = await graphqlRequest(
      app,
      `query Pages($accountId: ID!) { ...Pages }
       fragment Pages on Query { ${transactionPages(6)} }`,
      { token, variables: { accountId } },
    ).expect(400);

    expectRejected(response.body as GraphqlBody<unknown>, TOO_MANY_ROOT_FIELDS);
  });

  it('rejects 6 aliased mutations without recording any of them', async () => {
    const mutations = aliases(
      6,
      (index) =>
        `credit${index}: createTransaction(input: { accountId: $accountId, type: CREDIT, amount: "1.00", idempotencyKey: "${randomUUID()}" }) { id }`,
    );

    const response = await graphqlRequest(
      app,
      `mutation Credits($accountId: ID!) { ${mutations} }`,
      { token, variables: { accountId } },
    ).expect(400);

    expectRejected(response.body as GraphqlBody<unknown>, TOO_MANY_ROOT_FIELDS);
    const rows = await app
      .get(DataSource)
      .query<{ count: string }[]>('SELECT count(*) FROM transactions');
    expect(rows).toEqual([{ count: '1' }]);
  });

  it('rejects an oversized operation before running any resolver, even without a token', async () => {
    const response = await graphqlRequest(
      app,
      `query Pages($accountId: ID!) { ${transactionPages(6)} }`,
      { variables: { accountId } },
    ).expect(400);

    expectRejected(response.body as GraphqlBody<unknown>, TOO_MANY_ROOT_FIELDS);
  });

  it('keeps introspection working outside production', async () => {
    const response = await graphqlRequest(
      app,
      '{ __schema { queryType { fields { name type { kind ofType { kind ofType { name } } } } } } }',
    ).expect(200);

    expect((response.body as GraphqlBody<unknown>).errors).toBeUndefined();
  });
});
