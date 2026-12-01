import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Money } from '../../common/money/money';
import { TransactionContext } from '../../database/transaction-runner';
import { entityManagerOf } from '../../database/typeorm-transaction-runner';
import { BalanceTotals } from '../domain/balance-totals';
import { TransactionType } from '../domain/transaction-type.enum';
import { Transaction } from '../domain/transaction.entity';
import {
  TransactionPage,
  TransactionPageQuery,
  TransactionsRepository,
} from '../domain/transactions.repository';

const ALIAS = 't';

// Exact created_at as text: a JavaScript Date would drop the microseconds and
// a cursor built from it could skip or repeat rows that share a millisecond.
const POSITION_CREATED_AT = `to_char(${ALIAS}.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

interface PositionRow {
  t_id: string;
  position_created_at: string;
}

interface TotalsRow {
  total_credits: string;
  total_debits: string;
  transaction_count: string;
}

@Injectable()
export class TypeOrmTransactionsRepository implements TransactionsRepository {
  constructor(
    @InjectRepository(Transaction)
    private readonly repository: Repository<Transaction>,
  ) {}

  findByIdempotencyKey(
    context: TransactionContext,
    accountId: string,
    idempotencyKey: string,
  ): Promise<Transaction | null> {
    return entityManagerOf(context).findOneBy(Transaction, {
      accountId,
      idempotencyKey,
    });
  }

  insert(
    context: TransactionContext,
    transaction: Transaction,
  ): Promise<Transaction> {
    return entityManagerOf(context).save(transaction);
  }

  /**
   * Keyset page over IDX_transactions_account_id_created_at, newest first.
   * Reads one extra row only to tell whether another page exists.
   */
  async findPage(query: TransactionPageQuery): Promise<TransactionPage> {
    const { entities, raw } = await this.pageQuery(query)
      .addSelect(POSITION_CREATED_AT, 'position_created_at')
      .orderBy(`${ALIAS}.created_at`, 'DESC')
      .addOrderBy(`${ALIAS}.id`, 'DESC')
      .limit(query.limit + 1)
      .getRawAndEntities<PositionRow>();

    const items = entities.slice(0, query.limit);
    const last = items.at(-1);
    const lastRow = last && raw.find((row) => row.t_id === last.id);
    return {
      items,
      hasNextPage: entities.length > query.limit,
      endPosition: lastRow
        ? { createdAt: lastRow.position_created_at, id: lastRow.t_id }
        : null,
    };
  }

  /** One aggregate over the account's index range; never loads the rows. */
  async summarize(accountId: string): Promise<BalanceTotals> {
    const row = await this.repository
      .createQueryBuilder(ALIAS)
      .select(
        `COALESCE(SUM(${ALIAS}.amount) FILTER (WHERE ${ALIAS}.type = :credit), 0)`,
        'total_credits',
      )
      .addSelect(
        `COALESCE(SUM(${ALIAS}.amount) FILTER (WHERE ${ALIAS}.type = :debit), 0)`,
        'total_debits',
      )
      .addSelect('COUNT(*)', 'transaction_count')
      .where(`${ALIAS}.account_id = :accountId`, { accountId })
      .setParameters({
        credit: TransactionType.CREDIT,
        debit: TransactionType.DEBIT,
      })
      .getRawOne<TotalsRow>();

    return {
      totalCredits: Money.fromCents(BigInt(row?.total_credits ?? 0)),
      totalDebits: Money.fromCents(BigInt(row?.total_debits ?? 0)),
      transactionCount: Number(row?.transaction_count ?? 0),
    };
  }

  private pageQuery(
    query: TransactionPageQuery,
  ): SelectQueryBuilder<Transaction> {
    const builder = this.repository
      .createQueryBuilder(ALIAS)
      .where(`${ALIAS}.account_id = :accountId`, {
        accountId: query.accountId,
      });
    if (query.type) {
      builder.andWhere(`${ALIAS}.type = :type`, { type: query.type });
    }
    if (query.from) {
      builder.andWhere(`${ALIAS}.created_at >= :from`, { from: query.from });
    }
    if (query.before) {
      builder.andWhere(`${ALIAS}.created_at < :before`, {
        before: query.before,
      });
    }
    if (query.after) {
      // Row comparison, so PostgreSQL uses it as an index condition on (created_at, id).
      builder.andWhere(
        `(${ALIAS}.created_at, ${ALIAS}.id) < (CAST(:afterCreatedAt AS timestamptz), CAST(:afterId AS uuid))`,
        {
          afterCreatedAt: query.after.createdAt,
          afterId: query.after.id,
        },
      );
    }
    return builder;
  }
}
