import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Money } from '../../common/money/money';
import { EnvironmentVariables } from '../../config/env.validation';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import { BalanceSummaryCache } from '../application/balance-summary.cache';
import { BalanceTotals } from '../domain/balance-totals';

/** Stored shape: cents as decimal strings, so a bigint is never serialized raw. */
interface CachedEntry {
  version: string;
  totalCredits: string;
  totalDebits: string;
  transactionCount: number;
}

interface VersionedTotals {
  version: string;
  totals: BalanceTotals;
}

// Bounds what BigInt parses from Redis. A larger total is simply recomputed from PostgreSQL.
const CENTS = /^\d{1,18}$/;

function keyOf(accountId: string): string {
  return `balance-summary:${accountId}`;
}

function isCachedEntry(value: unknown): value is CachedEntry {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.version === 'string' &&
    typeof entry.totalCredits === 'string' &&
    CENTS.test(entry.totalCredits) &&
    typeof entry.totalDebits === 'string' &&
    CENTS.test(entry.totalDebits) &&
    typeof entry.transactionCount === 'number' &&
    Number.isSafeInteger(entry.transactionCount) &&
    entry.transactionCount >= 0
  );
}

function toVersionedTotals(raw: string): VersionedTotals | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isCachedEntry(value)) {
    return null;
  }
  return {
    version: value.version,
    totals: {
      totalCredits: Money.fromCents(BigInt(value.totalCredits)),
      totalDebits: Money.fromCents(BigInt(value.totalDebits)),
      transactionCount: value.transactionCount,
    },
  };
}

@Injectable()
export class RedisBalanceSummaryCache implements BalanceSummaryCache {
  private readonly logger = new Logger(RedisBalanceSummaryCache.name);
  private readonly ttlSeconds: number;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.ttlSeconds = config.get('BALANCE_SUMMARY_CACHE_TTL_SECONDS', {
      infer: true,
    });
  }

  async get(accountId: string, version: string): Promise<BalanceTotals | null> {
    let raw: string | null;
    try {
      raw = await this.redis.get(keyOf(accountId));
    } catch (error) {
      this.logFailure('read', accountId, error);
      return null;
    }
    if (raw === null) {
      return null;
    }
    const entry = toVersionedTotals(raw);
    if (!entry) {
      // Treated as a miss; the next write replaces it.
      this.logger.warn({
        message: 'Ignored malformed balance summary cache entry',
        accountId,
      });
      return null;
    }
    return entry.version === version ? entry.totals : null;
  }

  async set(
    accountId: string,
    version: string,
    totals: BalanceTotals,
  ): Promise<void> {
    const entry: CachedEntry = {
      version,
      totalCredits: totals.totalCredits.toCents().toString(),
      totalDebits: totals.totalDebits.toCents().toString(),
      transactionCount: totals.transactionCount,
    };
    try {
      await this.redis.set(
        keyOf(accountId),
        JSON.stringify(entry),
        'EX',
        this.ttlSeconds,
      );
    } catch (error) {
      this.logFailure('write', accountId, error);
    }
  }

  async invalidate(accountId: string): Promise<void> {
    try {
      await this.redis.del(keyOf(accountId));
    } catch (error) {
      this.logFailure('invalidation', accountId, error);
    }
  }

  private logFailure(
    operation: string,
    accountId: string,
    error: unknown,
  ): void {
    this.logger.error({
      message: `Balance summary cache ${operation} failed`,
      accountId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
