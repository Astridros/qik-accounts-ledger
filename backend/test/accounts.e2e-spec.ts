import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { EnvironmentVariables } from '../src/config/env.validation';
import { createE2eApp, E2eApp, resetState } from './support/e2e-app';
import {
  GraphqlBody,
  GraphqlError,
  graphqlRequest,
  registerUser,
} from './support/graphql';

const ACCOUNT_FIELDS =
  'id accountNumber type currency balance createdAt updatedAt';

const CREATE_ACCOUNT = `mutation CreateAccount($input: CreateAccountInput!) {
  createAccount(input: $input) { ${ACCOUNT_FIELDS} }
}`;
const ACCOUNTS = `query Accounts { accounts { ${ACCOUNT_FIELDS} } }`;
const ACCOUNT = `query Account($id: ID!) { account(id: $id) { ${ACCOUNT_FIELDS} } }`;
const ACCOUNT_BALANCE = `query AccountBalance($id: ID!) {
  accountBalance(id: $id) { accountId balance currency }
}`;

interface AccountData {
  id: string;
  accountNumber: string;
  type: string;
  currency: string;
  balance: string;
  createdAt: string;
  updatedAt: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('Accounts (e2e)', () => {
  let app: E2eApp;
  let ana: string;
  let luis: string;

  const graphql = (
    query: string,
    token?: string,
    variables?: Record<string, unknown>,
  ) => graphqlRequest(app, query, { token, variables });

  const createAccount = async (
    token: string,
    input: Record<string, unknown> = { type: 'SAVINGS', currency: 'DOP' },
  ): Promise<AccountData> => {
    const response = await graphql(CREATE_ACCOUNT, token, { input }).expect(
      200,
    );
    const body = response.body as GraphqlBody<{ createAccount: AccountData }>;
    expect(body.errors).toBeUndefined();
    return body.data!.createAccount;
  };

  const errorsOf = async (
    query: string,
    token?: string,
    variables?: Record<string, unknown>,
  ): Promise<GraphqlError[]> => {
    const response = await graphql(query, token, variables);
    return (response.body as GraphqlBody<unknown>).errors ?? [];
  };

  const expectSingleError = async (
    code: string,
    query: string,
    token?: string,
    variables?: Record<string, unknown>,
  ): Promise<GraphqlError> => {
    const errors = await errorsOf(query, token, variables);
    expect(errors).toHaveLength(1);
    expect(errors[0].extensions.code).toBe(code);
    return errors[0];
  };

  beforeAll(async () => {
    app = await createE2eApp();
  });

  beforeEach(async () => {
    await resetState(app);
    ana = (await registerUser(app, 'ana@example.com')).accessToken;
    luis = (await registerUser(app, 'luis@example.com', 'Luis Gómez'))
      .accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('createAccount', () => {
    it('opens an account with a zero balance and a 10-digit number', async () => {
      const account = await createAccount(ana, {
        type: 'CHECKING',
        currency: 'USD',
      });

      expect(account).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
        accountNumber: expect.stringMatching(/^[1-9]\d{9}$/) as string,
        type: 'CHECKING',
        currency: 'USD',
        balance: '0.00',
        createdAt: expect.stringMatching(ISO_DATE) as string,
        updatedAt: expect.stringMatching(ISO_DATE) as string,
      });
    });

    it('assigns a different number to every account', async () => {
      const accounts = [
        await createAccount(ana),
        await createAccount(ana),
        await createAccount(luis),
      ];

      const numbers = new Set(accounts.map((a) => a.accountNumber));
      expect(numbers.size).toBe(3);
    });

    it('answers CONFLICT once the per-user limit is reached', async () => {
      const max = app
        .get(ConfigService<EnvironmentVariables, true>)
        .get('MAX_ACCOUNTS_PER_USER', { infer: true });
      await Promise.all(Array.from({ length: max }, () => createAccount(ana)));

      const error = await expectSingleError('CONFLICT', CREATE_ACCOUNT, ana, {
        input: { type: 'SAVINGS', currency: 'DOP' },
      });

      expect(error.message).toBe(`A user can have at most ${max} accounts`);
      await createAccount(luis);
    });

    it('serializes concurrent creations so the limit is never exceeded', async () => {
      const max = app
        .get(ConfigService<EnvironmentVariables, true>)
        .get('MAX_ACCOUNTS_PER_USER', { infer: true });

      const responses = await Promise.all(
        Array.from({ length: max + 3 }, () =>
          graphql(CREATE_ACCOUNT, ana, {
            input: { type: 'SAVINGS', currency: 'DOP' },
          }),
        ),
      );
      const codes = responses.map(
        (r) =>
          (r.body as GraphqlBody<unknown>).errors?.[0].extensions.code ?? 'OK',
      );

      expect(codes.filter((c) => c === 'OK')).toHaveLength(max);
      expect(codes.filter((c) => c === 'CONFLICT')).toHaveLength(3);
    });

    it.each([
      ['an unknown type', { type: 'BUSINESS', currency: 'DOP' }],
      ['an unknown currency', { type: 'SAVINGS', currency: 'EUR' }],
      ['a missing currency', { type: 'SAVINGS' }],
      [
        'an initial balance',
        { type: 'SAVINGS', currency: 'DOP', balance: '100.00' },
      ],
      ['an owner', { type: 'SAVINGS', currency: 'DOP', userId: randomUUID() }],
    ])('rejects %s as BAD_USER_INPUT', async (_case, input) => {
      await expectSingleError('BAD_USER_INPUT', CREATE_ACCOUNT, ana, { input });

      const response = await graphql(ACCOUNTS, ana).expect(200);
      expect(response.body).toEqual({ data: { accounts: [] } });
    });

    it('requires a token', async () => {
      await expectSingleError('UNAUTHENTICATED', CREATE_ACCOUNT, undefined, {
        input: { type: 'SAVINGS', currency: 'DOP' },
      });
    });
  });

  describe('accounts', () => {
    it('lists only the accounts of the caller, oldest first', async () => {
      const first = await createAccount(ana);
      await createAccount(luis);
      const second = await createAccount(ana, {
        type: 'CHECKING',
        currency: 'USD',
      });

      const response = await graphql(ACCOUNTS, ana).expect(200);

      expect(response.body).toEqual({ data: { accounts: [first, second] } });
    });

    it('returns an empty list for a user without accounts', async () => {
      await createAccount(luis);

      const response = await graphql(ACCOUNTS, ana).expect(200);

      expect(response.body).toEqual({ data: { accounts: [] } });
    });

    it('never exposes the owner', async () => {
      const errors = await errorsOf('query { accounts { id userId } }', ana);

      expect(errors[0].extensions.code).toBe('BAD_USER_INPUT');
    });

    it('requires a token', async () => {
      await expectSingleError('UNAUTHENTICATED', ACCOUNTS);
    });
  });

  describe.each([
    ['account', ACCOUNT],
    ['accountBalance', ACCOUNT_BALANCE],
  ])('%s', (field, query) => {
    it('answers NOT_FOUND for an account of another user', async () => {
      const foreign = await createAccount(luis);

      const response = await graphql(query, ana, { id: foreign.id }).expect(
        200,
      );

      expect(response.body).toEqual({
        data: null,
        errors: [
          {
            message: 'Account not found',
            locations: expect.any(Array) as unknown[],
            path: [field],
            extensions: { code: 'NOT_FOUND' },
          },
        ],
      });
    });

    it('answers exactly the same for an account that does not exist', async () => {
      const foreign = await createAccount(luis);

      const [ownedByOther, missing] = await Promise.all([
        graphql(query, ana, { id: foreign.id }),
        graphql(query, ana, { id: randomUUID() }),
      ]);

      expect(missing.status).toBe(ownedByOther.status);
      expect(missing.body).toEqual(ownedByOther.body);
    });

    it('rejects a malformed id as BAD_USER_INPUT with field details', async () => {
      const error = await expectSingleError('BAD_USER_INPUT', query, ana, {
        id: 'abc',
      });

      expect(error.extensions.details).toEqual([
        { field: 'id', messages: ['id must be a UUID'] },
      ]);
    });

    it('requires a token', async () => {
      await expectSingleError('UNAUTHENTICATED', query, undefined, {
        id: randomUUID(),
      });
    });

    it('never exposes stack traces or SQL in errors', async () => {
      const responses = await Promise.all([
        graphql(query, ana, { id: 'abc' }),
        graphql(query, ana, { id: "' OR 1=1 --" }),
        graphql(query, ana, { id: randomUUID() }),
      ]);

      for (const response of responses) {
        expect(JSON.stringify(response.body)).not.toMatch(
          /stacktrace|node_modules|at \w+ \(|SELECT|INSERT|relation "/i,
        );
      }
    });
  });

  describe('account', () => {
    it('returns the detail of an own account', async () => {
      const created = await createAccount(ana, {
        type: 'CHECKING',
        currency: 'USD',
      });

      const response = await graphql(ACCOUNT, ana, { id: created.id }).expect(
        200,
      );

      expect(response.body).toEqual({ data: { account: created } });
    });
  });

  describe('accountBalance', () => {
    it('returns the balance and currency of an own account', async () => {
      const created = await createAccount(ana, {
        type: 'SAVINGS',
        currency: 'USD',
      });

      const response = await graphql(ACCOUNT_BALANCE, ana, {
        id: created.id,
      }).expect(200);

      expect(response.body).toEqual({
        data: {
          accountBalance: {
            accountId: created.id,
            balance: '0.00',
            currency: 'USD',
          },
        },
      });
    });
  });
});
