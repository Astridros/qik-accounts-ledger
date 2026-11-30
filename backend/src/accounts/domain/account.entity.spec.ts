import { getMetadataArgsStorage } from 'typeorm';
import { Money } from '../../common/money/money';
import { User } from '../../users/domain/user.entity';
import { generateAccountNumber } from './account-number';
import { AccountType } from './account-type.enum';
import { Account } from './account.entity';
import { Currency } from './currency.enum';
import { InsufficientFundsError } from './insufficient-funds.error';

describe('Account', () => {
  it('opens with a zero balance and the given owner, type, currency and number', () => {
    const account = Account.open({
      userId: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
      accountNumber: '1234567890',
    });

    expect(account).toBeInstanceOf(Account);
    expect(account).toMatchObject({
      userId: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
      accountNumber: '1234567890',
      balance: 0n,
    });
  });

  describe('credit and debit', () => {
    const withBalance = (cents: bigint): Account =>
      Object.assign(
        Account.open({
          userId: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
          type: AccountType.CHECKING,
          currency: Currency.USD,
          accountNumber: '1234567890',
        }),
        { balance: cents },
      );

    it('adds a credit to the balance and returns the new balance', () => {
      const account = withBalance(10_000n);

      const balance = account.credit(Money.parse('0.50'));

      expect(balance.toString()).toBe('100.50');
      expect(account.balance).toBe(10_050n);
    });

    it('takes a debit from the balance and returns the new balance', () => {
      const account = withBalance(10_000n);

      const balance = account.debit(Money.parse('25.25'));

      expect(balance.toString()).toBe('74.75');
      expect(account.balance).toBe(7_475n);
    });

    it('allows a debit of the whole balance', () => {
      const account = withBalance(10_000n);

      expect(account.debit(Money.parse('100.00')).isZero()).toBe(true);
      expect(account.balance).toBe(0n);
    });

    it('rejects a debit above the balance without touching it', () => {
      const account = withBalance(10_000n);

      expect(() => account.debit(Money.parse('100.01'))).toThrow(
        InsufficientFundsError,
      );
      expect(account.balance).toBe(10_000n);
    });
  });

  it('belongs to a required User and never cascades its deletion', () => {
    const relation = getMetadataArgsStorage().relations.find(
      (r) => r.target === Account && r.propertyName === 'user',
    );

    expect(relation).toMatchObject({
      relationType: 'many-to-one',
      options: { nullable: false, onDelete: 'RESTRICT' },
    });
    expect((relation?.type as () => unknown)()).toBe(User);
  });
});

describe('generateAccountNumber', () => {
  it('produces 10-digit numbers without a leading zero', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateAccountNumber()).toMatch(/^[1-9]\d{9}$/);
    }
  });
});
