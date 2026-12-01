import { accountDto, summaryDto, transactionDto } from '../../test/accounts';
import { InvalidAmountError } from '../domain/amount';
import {
  mapSafely,
  toAccount,
  toBalanceSummary,
  toTransaction,
  toUser,
  UnexpectedResponseError,
} from './mappers';

describe('toUser', () => {
  it('keeps only the public fields of the user', () => {
    const dto = {
      id: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
      email: 'ana@example.com',
      fullName: 'Ana Pérez',
      __typename: 'User',
    };

    expect(toUser(dto)).toEqual({
      id: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
      email: 'ana@example.com',
      fullName: 'Ana Pérez',
    });
  });
});

describe('toAccount', () => {
  it('turns the API account into the domain model', () => {
    expect(
      toAccount(
        accountDto({ type: 'CHECKING', currency: 'USD', balance: '1500.50' }),
      ),
    ).toEqual({
      id: '0b4f2c6e-1d2a-4e8b-9c3d-5a6b7c8d9e01',
      accountNumber: '4123456789',
      type: 'CHECKING',
      currency: 'USD',
      balance: '1500.50',
      createdAt: new Date('2026-11-30T15:00:00.000Z'),
      updatedAt: new Date('2026-11-30T15:00:00.000Z'),
    });
  });

  it.each([
    ['an unknown type', { type: 'BROKERAGE' }],
    ['an unknown currency', { currency: 'EUR' }],
    ['an invalid date', { createdAt: 'yesterday' }],
  ])('rejects %s', (_case, change) => {
    expect(() => toAccount(accountDto(change))).toThrow(
      UnexpectedResponseError,
    );
  });

  it('rejects a balance that is not a two-decimal string', () => {
    expect(() => toAccount(accountDto({ balance: '1500' }))).toThrow(
      InvalidAmountError,
    );
  });
});

describe('toBalanceSummary', () => {
  it('turns the API summary into the domain model', () => {
    expect(
      toBalanceSummary(
        summaryDto({
          currentBalance: '60.00',
          totalCredits: '100.00',
          totalDebits: '40.00',
          transactionCount: 2,
        }),
      ),
    ).toEqual({
      accountId: '0b4f2c6e-1d2a-4e8b-9c3d-5a6b7c8d9e01',
      currency: 'DOP',
      currentBalance: '60.00',
      totalCredits: '100.00',
      totalDebits: '40.00',
      transactionCount: 2,
    });
  });

  it.each([
    ['a malformed total', { totalDebits: '-5.00' }, InvalidAmountError],
    ['a fractional count', { transactionCount: 1.5 }, UnexpectedResponseError],
    ['a negative count', { transactionCount: -1 }, UnexpectedResponseError],
  ])('rejects %s', (_case, change, error) => {
    expect(() => toBalanceSummary(summaryDto(change))).toThrow(error);
  });
});

describe('toTransaction', () => {
  it('turns the API transaction into the domain model', () => {
    expect(
      toTransaction(
        transactionDto({
          type: 'DEBIT',
          amount: '40.00',
          balanceAfter: '60.00',
        }),
      ),
    ).toEqual({
      id: 'f2c1a7d4-0b3e-4c5d-8e9f-1a2b3c4d5e6f',
      accountId: '0b4f2c6e-1d2a-4e8b-9c3d-5a6b7c8d9e01',
      type: 'DEBIT',
      amount: '40.00',
      balanceAfter: '60.00',
      description: 'Depósito',
      createdAt: new Date('2026-11-30T23:45:00.000Z'),
    });
  });

  it('keeps a missing description as null', () => {
    expect(
      toTransaction(transactionDto({ description: null })).description,
    ).toBeNull();
  });

  it.each([
    ['an unknown type', { type: 'TRANSFER' }, UnexpectedResponseError],
    ['an invalid date', { createdAt: 'hoy' }, UnexpectedResponseError],
    ['a malformed amount', { amount: '40' }, InvalidAmountError],
    ['a negative balance', { balanceAfter: '-1.00' }, InvalidAmountError],
  ])('rejects %s', (_case, change, error) => {
    expect(() => toTransaction(transactionDto(change))).toThrow(error);
  });
});

describe('mapSafely', () => {
  it('maps data that arrived', () => {
    expect(mapSafely(accountDto(), toAccount).value?.accountNumber).toBe(
      '4123456789',
    );
  });

  it('reports nothing while there is no data yet', () => {
    expect(mapSafely(undefined, toAccount)).toEqual({
      value: null,
      error: null,
    });
  });

  it('turns a broken contract into an error instead of throwing', () => {
    const result = mapSafely(accountDto({ balance: 'abc' }), toAccount);

    expect(result.value).toBeNull();
    expect(result.error).toBeInstanceOf(InvalidAmountError);
  });
});
