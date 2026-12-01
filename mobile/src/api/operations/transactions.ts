import { gql, TypedDocumentNode } from '@apollo/client';
import { TransactionDto, TransactionPageDto } from '../api-types';
import { TransactionFilterInput } from '../transaction-filter';

const TRANSACTION_FIELDS = gql`
  fragment TransactionFields on Transaction {
    id
    accountId
    type
    amount
    balanceAfter
    description
    createdAt
  }
`;

export interface TransactionsQuery {
  transactions: TransactionPageDto;
}

export interface TransactionsVariables {
  accountId: string;
  /** Left out entirely when nothing is filtered; see buildTransactionFilter. */
  filter?: TransactionFilterInput;
  first: number;
  after?: string;
}

export const TRANSACTIONS_QUERY: TypedDocumentNode<
  TransactionsQuery,
  TransactionsVariables
> = gql`
  query Transactions(
    $accountId: ID!
    $filter: TransactionFilterInput
    $first: Int
    $after: String
  ) {
    transactions(
      accountId: $accountId
      filter: $filter
      first: $first
      after: $after
    ) {
      items {
        ...TransactionFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
  ${TRANSACTION_FIELDS}
`;

export interface CreateTransactionMutation {
  createTransaction: TransactionDto;
}

export interface CreateTransactionVariables {
  input: {
    accountId: string;
    type: string;
    amount: string;
    description?: string;
    idempotencyKey: string;
  };
}

export const CREATE_TRANSACTION_MUTATION: TypedDocumentNode<
  CreateTransactionMutation,
  CreateTransactionVariables
> = gql`
  mutation CreateTransaction($input: CreateTransactionInput!) {
    createTransaction(input: $input) {
      ...TransactionFields
    }
  }
  ${TRANSACTION_FIELDS}
`;
