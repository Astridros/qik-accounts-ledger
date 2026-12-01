import { toAccount } from '../api/mappers';
import { ACCOUNT_QUERY, AccountQuery } from '../api/operations/accounts';
import { Account } from '../domain/account';
import { QueryState, useMappedQuery } from './useMappedQuery';

function selectAccount(data: AccountQuery): Account {
  return toAccount(data.account);
}

export function useAccount(id: Account['id']): QueryState<Account> {
  return useMappedQuery(ACCOUNT_QUERY, { id }, selectAccount);
}
