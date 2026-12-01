import { gql, TypedDocumentNode } from '@apollo/client';
import { AccountDto, BalanceSummaryDto } from '../api-types';

export const ACCOUNT_FIELDS: TypedDocumentNode<AccountDto> = gql`
  fragment AccountFields on Account {
    id
    accountNumber
    type
    currency
    balance
    createdAt
    updatedAt
  }
`;

export interface AccountsQuery {
  accounts: AccountDto[];
}

export const ACCOUNTS_QUERY: TypedDocumentNode<
  AccountsQuery,
  Record<string, never>
> = gql`
  query Accounts {
    accounts {
      ...AccountFields
    }
  }
  ${ACCOUNT_FIELDS}
`;

export interface AccountQuery {
  account: AccountDto;
}

export const ACCOUNT_QUERY: TypedDocumentNode<AccountQuery, { id: string }> =
  gql`
    query Account($id: ID!) {
      account(id: $id) {
        ...AccountFields
      }
    }
    ${ACCOUNT_FIELDS}
  `;

export interface CreateAccountMutation {
  createAccount: AccountDto;
}

export interface CreateAccountVariables {
  input: { type: string; currency: string };
}

export const CREATE_ACCOUNT_MUTATION: TypedDocumentNode<
  CreateAccountMutation,
  CreateAccountVariables
> = gql`
  mutation CreateAccount($input: CreateAccountInput!) {
    createAccount(input: $input) {
      ...AccountFields
    }
  }
  ${ACCOUNT_FIELDS}
`;

export interface BalanceSummaryQuery {
  balanceSummary: BalanceSummaryDto;
}

export const BALANCE_SUMMARY_QUERY: TypedDocumentNode<
  BalanceSummaryQuery,
  { accountId: string }
> = gql`
  query BalanceSummary($accountId: ID!) {
    balanceSummary(accountId: $accountId) {
      accountId
      currency
      currentBalance
      totalCredits
      totalDebits
      transactionCount
    }
  }
`;
