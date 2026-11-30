import { getMetadataArgsStorage } from 'typeorm';
import { User } from '../../users/domain/user.entity';
import { generateAccountNumber } from './account-number';
import { AccountType } from './account-type.enum';
import { Account } from './account.entity';
import { Currency } from './currency.enum';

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
