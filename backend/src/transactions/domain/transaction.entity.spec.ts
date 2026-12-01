import { randomUUID } from 'node:crypto';
import { getMetadataArgsStorage } from 'typeorm';
import { AccountType } from '../../accounts/domain/account-type.enum';
import { Account } from '../../accounts/domain/account.entity';
import { Currency } from '../../accounts/domain/currency.enum';
import { InsufficientFundsError } from '../../accounts/domain/insufficient-funds.error';
import { Money } from '../../common/money/money';
import { TransactionType } from './transaction-type.enum';
import { Transaction, TransactionRequest } from './transaction.entity';

function accountWith(balance: string): Account {
  return Object.assign(
    Account.open({
      userId: randomUUID(),
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
      accountNumber: '1234567890',
    }),
    { id: randomUUID(), balance: Money.parse(balance).toCents() },
  );
}

function request(
  overrides: Partial<TransactionRequest> = {},
): TransactionRequest {
  return {
    type: TransactionType.CREDIT,
    amount: Money.parse('100.00'),
    description: null,
    idempotencyKey: randomUUID(),
    ...overrides,
  };
}

describe('Transaction', () => {
  describe('record', () => {
    it('records a credit with the balance it leaves on the account', () => {
      const account = accountWith('50.00');
      const credit = request({ description: 'Salary' });

      const transaction = Transaction.record(account, credit);

      expect(transaction).toMatchObject({
        accountId: account.id,
        type: TransactionType.CREDIT,
        amount: 10_000n,
        balanceAfter: 15_000n,
        description: 'Salary',
        idempotencyKey: credit.idempotencyKey,
      });
      expect(account.balance).toBe(15_000n);
    });

    it('records a debit with the balance it leaves on the account', () => {
      const account = accountWith('100.00');

      const transaction = Transaction.record(
        account,
        request({ type: TransactionType.DEBIT, amount: Money.parse('40.10') }),
      );

      expect(transaction.balanceAfter).toBe(5_990n);
      expect(account.balance).toBe(5_990n);
    });

    it('refuses a debit above the balance and leaves the account intact', () => {
      const account = accountWith('10.00');

      expect(() =>
        Transaction.record(
          account,
          request({
            type: TransactionType.DEBIT,
            amount: Money.parse('10.01'),
          }),
        ),
      ).toThrow(InsufficientFundsError);
      expect(account.balance).toBe(1_000n);
    });
  });

  describe('matches', () => {
    const original = request({ description: 'Rent' });
    const recorded = Transaction.record(accountWith('0.00'), original);

    it('matches a retry with the same data', () => {
      expect(
        recorded.matches({ ...original, amount: Money.parse('100') }),
      ).toBe(true);
    });

    it.each([
      ['type', { type: TransactionType.DEBIT }],
      ['amount', { amount: Money.parse('100.01') }],
      ['description', { description: 'Other' }],
      ['missing description', { description: null }],
    ])('does not match a different %s', (_field, change) => {
      expect(recorded.matches({ ...original, ...change })).toBe(false);
    });
  });

  it('takes createdAt from clock_timestamp() so it follows the lock order', () => {
    const createdAt = getMetadataArgsStorage().columns.find(
      (c) => c.target === Transaction && c.propertyName === 'createdAt',
    );

    expect((createdAt?.options.default as () => string)()).toBe(
      'clock_timestamp()',
    );
  });

  it('belongs to a required Account and never cascades its deletion', () => {
    const relations = getMetadataArgsStorage().relations;
    const toAccount = relations.find(
      (r) => r.target === Transaction && r.propertyName === 'account',
    );

    expect(toAccount).toMatchObject({
      relationType: 'many-to-one',
      options: { nullable: false, onDelete: 'RESTRICT' },
    });
    expect((toAccount?.type as () => unknown)()).toBe(Account);
    expect(
      relations.filter(
        (r) => r.target === Account && r.relationType === 'one-to-many',
      ),
    ).toEqual([]);
  });
});
