import { toAccount } from '../api/mappers';
import { ACCOUNTS_QUERY, AccountsQuery } from '../api/operations/accounts';
import { Account } from '../domain/account';
import { QueryState, useMappedQuery } from './useMappedQuery';

const NO_VARIABLES = {};

function selectAccounts(data: AccountsQuery): Account[] {
  return data.accounts.map(toAccount);
}

/** Accounts of the signed-in user, oldest first. */
export function useAccounts(): QueryState<Account[]> {
  return useMappedQuery(ACCOUNTS_QUERY, NO_VARIABLES, selectAccounts);
}
