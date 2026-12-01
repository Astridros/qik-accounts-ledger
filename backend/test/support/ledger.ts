import { randomUUID } from 'node:crypto';
import { E2eApp } from './e2e-app';
import { GraphqlBody, graphqlRequest } from './graphql';

const CREATE_ACCOUNT = `mutation CreateAccount($input: CreateAccountInput!) {
  createAccount(input: $input) { id }
}`;
const CREATE_TRANSACTION = `mutation CreateTransaction($input: CreateTransactionInput!) {
  createTransaction(input: $input) { id type amount balanceAfter createdAt }
}`;

export interface RecordedTransaction {
  id: string;
  type: 'CREDIT' | 'DEBIT';
  amount: string;
  balanceAfter: string;
  createdAt: string;
}

export async function createAccount(
  app: E2eApp,
  token: string,
  currency = 'DOP',
): Promise<string> {
  const response = await graphqlRequest(app, CREATE_ACCOUNT, {
    token,
    variables: { input: { type: 'SAVINGS', currency } },
  }).expect(200);
  return (response.body as GraphqlBody<{ createAccount: { id: string } }>).data!
    .createAccount.id;
}

export async function recordTransaction(
  app: E2eApp,
  token: string,
  accountId: string,
  type: 'CREDIT' | 'DEBIT',
  amount: string,
): Promise<RecordedTransaction> {
  const response = await graphqlRequest(app, CREATE_TRANSACTION, {
    token,
    variables: {
      input: { accountId, type, amount, idempotencyKey: randomUUID() },
    },
  }).expect(200);
  const body = response.body as GraphqlBody<{
    createTransaction: RecordedTransaction;
  }>;
  if (!body.data) {
    throw new Error(`Transaction failed: ${JSON.stringify(body.errors)}`);
  }
  return body.data.createTransaction;
}
