import { TransactionType } from '../domain/transaction';
import { endOfDayIso, startOfDayIso } from '../utils/date-range';

/** What the user picked; null means "not filtering by this". */
export interface TransactionFilters {
  type: TransactionType | null;
  from: Date | null;
  to: Date | null;
}

export const NO_FILTERS: TransactionFilters = {
  type: null,
  from: null,
  to: null,
};

export interface TransactionFilterInput {
  type?: TransactionType;
  from?: string;
  to?: string;
}

/**
 * The only place that builds the GraphQL filter. Empty fields are left out and
 * no filter at all gives undefined, so "no filters" is always the same cached
 * list, also after removing the last filter.
 */
export function buildTransactionFilter(
  filters: TransactionFilters,
): TransactionFilterInput | undefined {
  const input: TransactionFilterInput = {};
  if (filters.type) input.type = filters.type;
  if (filters.from) input.from = startOfDayIso(filters.from);
  if (filters.to) input.to = endOfDayIso(filters.to);
  return Object.keys(input).length > 0 ? input : undefined;
}

export function hasFilters(filters: TransactionFilters): boolean {
  return buildTransactionFilter(filters) !== undefined;
}
