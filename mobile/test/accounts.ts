import {
  AccountDto,
  BalanceSummaryDto,
  TransactionDto,
} from '../src/api/api-types';

/** An account as the API sends it, with the __typename Apollo needs to normalize it. */
export function accountDto(
  overrides: Partial<AccountDto> = {},
): AccountDto & { __typename: 'Account' } {
  return {
    __typename: 'Account',
    id: '0b4f2c6e-1d2a-4e8b-9c3d-5a6b7c8d9e01',
    accountNumber: '4123456789',
    type: 'SAVINGS',
    currency: 'DOP',
    balance: '0.00',
    createdAt: '2026-11-30T15:00:00.000Z',
    updatedAt: '2026-11-30T15:00:00.000Z',
    ...overrides,
  };
}

export function summaryDto(
  overrides: Partial<BalanceSummaryDto> = {},
): BalanceSummaryDto & { __typename: 'BalanceSummary' } {
  return {
    __typename: 'BalanceSummary',
    accountId: '0b4f2c6e-1d2a-4e8b-9c3d-5a6b7c8d9e01',
    currency: 'DOP',
    currentBalance: '0.00',
    totalCredits: '0.00',
    totalDebits: '0.00',
    transactionCount: 0,
    ...overrides,
  };
}

export function transactionDto(
  overrides: Partial<TransactionDto> = {},
): TransactionDto & { __typename: 'Transaction' } {
  return {
    __typename: 'Transaction',
    id: 'f2c1a7d4-0b3e-4c5d-8e9f-1a2b3c4d5e6f',
    accountId: '0b4f2c6e-1d2a-4e8b-9c3d-5a6b7c8d9e01',
    type: 'CREDIT',
    amount: '1000.00',
    balanceAfter: '1000.00',
    description: 'Depósito',
    createdAt: '2026-11-30T23:45:00.000Z',
    ...overrides,
  };
}

/** A page of movements as the API sends it. */
export function transactionPage(
  items: ReturnType<typeof transactionDto>[],
  endCursor: string | null = null,
) {
  return {
    __typename: 'TransactionPage',
    items,
    pageInfo: {
      __typename: 'PageInfo',
      hasNextPage: endCursor !== null,
      endCursor,
    },
  };
}
