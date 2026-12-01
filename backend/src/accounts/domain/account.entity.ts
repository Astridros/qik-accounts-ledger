import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Money } from '../../common/money/money';
import { bigintTransformer } from '../../database/bigint.transformer';
import { User } from '../../users/domain/user.entity';
import { AccountType } from './account-type.enum';
import { BalanceLimitExceededError } from './balance-limit-exceeded.error';
import { Currency } from './currency.enum';
import { InsufficientFundsError } from './insufficient-funds.error';

export const ACCOUNT_NUMBER_UNIQUE_CONSTRAINT = 'UQ_accounts_account_number';
export const ACCOUNT_USER_FOREIGN_KEY = 'FK_accounts_user_id';

export interface OpenAccountParams {
  userId: string;
  type: AccountType;
  currency: Currency;
  accountNumber: string;
}

@Entity({ name: 'accounts' })
@Unique(ACCOUNT_NUMBER_UNIQUE_CONSTRAINT, ['accountNumber'])
@Check('CHK_accounts_balance_non_negative', `"balance" >= 0`)
@Check(
  'CHK_accounts_account_number_format',
  `"account_number" ~ '^[1-9][0-9]{9}$'`,
)
// Serves the foreign key, the owner's list ordered by creation and the per-user count.
@Index('IDX_accounts_user_id_created_at', ['userId', 'createdAt', 'id'])
export class Account {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_accounts' })
  id: string;

  @Column({ name: 'account_number', type: 'varchar', length: 10 })
  accountNumber: string;

  @Column({ type: 'enum', enum: AccountType, enumName: 'account_type' })
  type: AccountType;

  @Column({ type: 'enum', enum: Currency, enumName: 'account_currency' })
  currency: Currency;

  /** In cents. */
  @Column({ type: 'bigint', default: 0, transformer: bigintTransformer })
  balance: bigint;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  // RESTRICT: an account holds money, so deleting its owner must never cascade.
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: ACCOUNT_USER_FOREIGN_KEY,
  })
  user?: User;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  static open(params: OpenAccountParams): Account {
    return Object.assign(new Account(), { ...params, balance: 0n });
  }

  /** Adds the amount to the balance, which must still fit in its BIGINT column, and returns the new balance. */
  credit(amount: Money): Money {
    const current = Money.fromCents(this.balance);
    if (amount.isGreaterThan(Money.MAX.subtract(current))) {
      throw new BalanceLimitExceededError();
    }
    const balance = current.add(amount);
    this.balance = balance.toCents();
    return balance;
  }

  /** Takes the amount from the balance, which can never go below zero. */
  debit(amount: Money): Money {
    const current = Money.fromCents(this.balance);
    if (amount.isGreaterThan(current)) {
      throw new InsufficientFundsError();
    }
    const balance = current.subtract(amount);
    this.balance = balance.toCents();
    return balance;
  }
}
