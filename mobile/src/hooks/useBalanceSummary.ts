import { toBalanceSummary } from '../api/mappers';
import {
  BALANCE_SUMMARY_QUERY,
  BalanceSummaryQuery,
} from '../api/operations/accounts';
import { Account } from '../domain/account';
import { BalanceSummary } from '../domain/balance-summary';
import { QueryState, useMappedQuery } from './useMappedQuery';

function selectSummary(data: BalanceSummaryQuery): BalanceSummary {
  return toBalanceSummary(data.balanceSummary);
}

export function useBalanceSummary(
  accountId: Account['id'],
): QueryState<BalanceSummary> {
  return useMappedQuery(BALANCE_SUMMARY_QUERY, { accountId }, selectSummary);
}
