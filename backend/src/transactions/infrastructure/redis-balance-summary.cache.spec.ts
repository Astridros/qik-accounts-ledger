import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { RedisBalanceSummaryCache } from './redis-balance-summary.cache';

const ACCOUNT_ID = '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44';

describe('RedisBalanceSummaryCache', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('removes the summary stored under balance-summary:<accountId>', async () => {
    const store = new Map([
      [`balance-summary:${ACCOUNT_ID}`, '{}'],
      ['balance-summary:other', '{}'],
    ]);
    const redis = {
      del: (key: string) => Promise.resolve(store.delete(key) ? 1 : 0),
    };

    await new RedisBalanceSummaryCache(redis as unknown as Redis).invalidate(
      ACCOUNT_ID,
    );

    expect([...store.keys()]).toEqual(['balance-summary:other']);
  });

  it('never fails the caller when Redis is unavailable', async () => {
    const redis = {
      del: () => Promise.reject(new Error('Connection is closed.')),
    };

    await expect(
      new RedisBalanceSummaryCache(redis as unknown as Redis).invalidate(
        ACCOUNT_ID,
      ),
    ).resolves.toBeUndefined();
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: ACCOUNT_ID }),
    );
  });
});
