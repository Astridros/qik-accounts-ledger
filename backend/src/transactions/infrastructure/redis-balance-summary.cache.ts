import { Inject, Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import { BalanceSummaryCache } from '../application/balance-summary.cache';

function keyOf(accountId: string): string {
  return `balance-summary:${accountId}`;
}

@Injectable()
export class RedisBalanceSummaryCache implements BalanceSummaryCache {
  private readonly logger = new Logger(RedisBalanceSummaryCache.name);

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async invalidate(accountId: string): Promise<void> {
    try {
      await this.redis.del(keyOf(accountId));
    } catch (error) {
      this.logger.error({
        message: 'Balance summary cache invalidation failed',
        accountId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
