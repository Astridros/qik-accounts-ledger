import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { RedisThrottlerStorage } from './redis-throttler.storage';

function storageWith(
  evalResult: () => Promise<unknown>,
): RedisThrottlerStorage {
  return new RedisThrottlerStorage({ eval: evalResult } as unknown as Redis);
}

describe('RedisThrottlerStorage', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('converts the Redis counters to the record the guard expects', async () => {
    const storage = storageWith(() => Promise.resolve([6, 41_200, 60_000]));

    const record = await storage.increment('key', 60_000, 5, 60_000, 'default');

    expect(record).toEqual({
      totalHits: 6,
      timeToExpire: 42,
      isBlocked: true,
      timeToBlockExpire: 60,
    });
  });

  it('reports an unblocked request under the limit', async () => {
    const storage = storageWith(() => Promise.resolve([1, 60_000, 0]));

    const record = await storage.increment('key', 60_000, 5, 60_000, 'default');

    expect(record.isBlocked).toBe(false);
    expect(record.timeToBlockExpire).toBe(0);
  });

  it('lets the request through when Redis is unavailable', async () => {
    const storage = storageWith(() =>
      Promise.reject(new Error('Connection is closed.')),
    );

    const record = await storage.increment('key', 60_000, 5, 60_000, 'default');

    expect(record).toEqual({
      totalHits: 0,
      timeToExpire: 60,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
    expect(Logger.prototype.error).toHaveBeenCalled();
  });
});
