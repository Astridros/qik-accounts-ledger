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
} from 'typeorm';
import { Account } from '../../accounts/domain/account.entity';
import { Money } from '../../common/money/money';
import { bigintTransformer } from '../../database/bigint.transformer';
import { TransactionType } from './transaction-type.enum';

const TRANSACTION_ACCOUNT_FOREIGN_KEY = 'FK_transactions_account_id';
export const TRANSACTION_DESCRIPTION_MAX_LENGTH = 140;

/** What the client asked for; the idempotency key identifies it within the account. */
export interface TransactionRequest {
  type: TransactionType;
  amount: Money;
  description: string | null;
  idempotencyKey: string;
}

/** Immutable ledger entry: inserted once, never updated or deleted (enforced by a trigger). */
@Entity({ name: 'transactions' })
@Unique('UQ_transactions_account_id_idempotency_key', [
  'accountId',
  'idempotencyKey',
])
@Check('CHK_transactions_amount_positive', `"amount" > 0`)
@Check('CHK_transactions_balance_after_non_negative', `"balance_after" >= 0`)
@Check(
  'CHK_transactions_description_not_blank',
  `"description" IS NULL OR length(btrim("description")) > 0`,
)
// Keyset pagination of an account's movements by (createdAt, id); also serves the foreign key.
@Index('IDX_transactions_account_id_created_at', [
  'accountId',
  'createdAt',
  'id',
])
export class Transaction {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_transactions',
  })
  id: string;

  @Column({ name: 'account_id', type: 'uuid' })
  accountId: string;

  // RESTRICT: the ledger is the history of the money; an account with movements is never deleted.
  @ManyToOne(() => Account, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'account_id',
    foreignKeyConstraintName: TRANSACTION_ACCOUNT_FOREIGN_KEY,
  })
  account?: Account;

  @Column({ type: 'enum', enum: TransactionType, enumName: 'transaction_type' })
  type: TransactionType;

  /** In cents. */
  @Column({ type: 'bigint', transformer: bigintTransformer })
  amount: bigint;

  /** Balance of the account right after this transaction, in cents. */
  @Column({
    name: 'balance_after',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  balanceAfter: bigint;

  @Column({
    type: 'varchar',
    length: TRANSACTION_DESCRIPTION_MAX_LENGTH,
    nullable: true,
  })
  description: string | null;

  @Column({ name: 'idempotency_key', type: 'uuid' })
  idempotencyKey: string;

  // clock_timestamp() instead of now(): the row is inserted after the account
  // lock is granted, so creation order matches the order of balanceAfter.
  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'clock_timestamp()',
  })
  createdAt: Date;

  /** Applies the request to the account balance and records the resulting entry. */
  static record(account: Account, request: TransactionRequest): Transaction {
    const balanceAfter =
      request.type === TransactionType.CREDIT
        ? account.credit(request.amount)
        : account.debit(request.amount);
    return Object.assign(new Transaction(), {
      accountId: account.id,
      type: request.type,
      amount: request.amount.toCents(),
      balanceAfter: balanceAfter.toCents(),
      description: request.description,
      idempotencyKey: request.idempotencyKey,
    });
  }

  /** True when a retried request carries the same data this entry was recorded with. */
  matches(request: TransactionRequest): boolean {
    return (
      this.type === request.type &&
      this.amount === request.amount.toCents() &&
      this.description === request.description
    );
  }
}
