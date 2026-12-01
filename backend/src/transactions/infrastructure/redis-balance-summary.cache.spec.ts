import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InMemoryRedis } from '../../../test/support/in-memory-redis';
import { Money } from '../../common/money/money';
import { EnvironmentVariables } from '../../config/env.validation';
import { BalanceTotals } from '../domain/balance-totals';
import { RedisBalanceSummaryCache } from './redis-balance-summary.cache';

const ACCOUNT_ID = '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44';
const KEY = `balance-summary:${ACCOUNT_ID}`;
const VERSION = '2026-11-30T14:00:00.123Z';
const TTL_SECONDS = 300;

const totals: BalanceTotals = {
  totalCredits: Money.parse('1500.75'),
  totalDebits: Money.parse('200.00'),
  transactionCount: 4,
};

describe('RedisBalanceSummaryCache', () => {
  let redis: InMemoryRedis;
  let cache: RedisBalanceSummaryCache;

  const store = (entry: unknown) =>
    redis.store.set(KEY, { value: JSON.stringify(entry) });

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    redis = new InMemoryRedis();
    cache = new RedisBalanceSummaryCache(
      redis.asClient(),
      new ConfigService<EnvironmentVariables, true>({
        BALANCE_SUMMARY_CACHE_TTL_SECONDS: TTL_SECONDS,
      }),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('stores the totals as cents strings under balance-summary:<accountId> with the TTL', async () => {
    await cache.set(ACCOUNT_ID, VERSION, totals);

    expect(redis.store.get(KEY)).toEqual({
      value: JSON.stringify({
        version: VERSION,
        totalCredits: '150075',
        totalDebits: '20000',
        transactionCount: 4,
      }),
      ttlSeconds: TTL_SECONDS,
    });
  });

  it('returns the totals stored for the same version', async () => {
    await cache.set(ACCOUNT_ID, VERSION, totals);

    expect(await cache.get(ACCOUNT_ID, VERSION)).toEqual(totals);
  });

  it('misses when the totals were stored for another version', async () => {
    await cache.set(ACCOUNT_ID, VERSION, totals);

    expect(await cache.get(ACCOUNT_ID, '2026-11-30T14:00:00.124Z')).toBeNull();
  });

  it('misses when nothing is stored', async () => {
    expect(await cache.get(ACCOUNT_ID, VERSION)).toBeNull();
  });

  it.each([
    ['not JSON', 'not json'],
    [
      'a negative total',
      {
        version: VERSION,
        totalCredits: '-1',
        totalDebits: '0',
        transactionCount: 0,
      },
    ],
    [
      'a total above BIGINT',
      {
        version: VERSION,
        totalCredits: '9'.repeat(19),
        totalDebits: '0',
        transactionCount: 0,
      },
    ],
    [
      'a fractional count',
      {
        version: VERSION,
        totalCredits: '1',
        totalDebits: '0',
        transactionCount: 1.5,
      },
    ],
    [
      'a missing field',
      { version: VERSION, totalCredits: '1', totalDebits: '0' },
    ],
  ])('treats %s as a miss', async (_case, entry) => {
    if (typeof entry === 'string') {
      redis.store.set(KEY, { value: entry });
    } else {
      store(entry);
    }

    expect(await cache.get(ACCOUNT_ID, VERSION)).toBeNull();
    expect(jest.mocked(Logger.prototype.warn)).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: ACCOUNT_ID }),
    );
  });

  it('removes only the summary of the account on invalidate', async () => {
    await cache.set(ACCOUNT_ID, VERSION, totals);
    await cache.set('other', VERSION, totals);

    await cache.invalidate(ACCOUNT_ID);

    expect([...redis.store.keys()]).toEqual(['balance-summary:other']);
  });

  it('never fails the caller when Redis is unavailable', async () => {
    redis.down = true;

    await expect(cache.get(ACCOUNT_ID, VERSION)).resolves.toBeNull();
    await expect(
      cache.set(ACCOUNT_ID, VERSION, totals),
    ).resolves.toBeUndefined();
    await expect(cache.invalidate(ACCOUNT_ID)).resolves.toBeUndefined();
    for (const operation of ['read', 'write', 'invalidation']) {
      expect(jest.mocked(Logger.prototype.error)).toHaveBeenCalledWith({
        message: `Balance summary cache ${operation} failed`,
        accountId: ACCOUNT_ID,
        error: 'Connection is closed.',
      });
    }
  });
});
