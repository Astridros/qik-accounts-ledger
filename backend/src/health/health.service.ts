import { Inject, Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { REDIS_CLIENT } from '../redis/redis.constants';
import { DependencyStatus, HealthResponseDto } from './health-response.dto';

const CHECK_TIMEOUT_MS = 2000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async check(): Promise<HealthResponseDto> {
    const [database, redis] = await Promise.all([
      this.probe('database', () => this.dataSource.query('SELECT 1')),
      this.probe('redis', () => this.redis.ping()),
    ]);
    const healthy = database === 'up' && redis === 'up';
    return { status: healthy ? 'ok' : 'error', checks: { database, redis } };
  }

  private async probe(
    dependency: string,
    run: () => Promise<unknown>,
  ): Promise<DependencyStatus> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Timed out after ${CHECK_TIMEOUT_MS} ms`)),
        CHECK_TIMEOUT_MS,
      );
    });

    try {
      await Promise.race([run(), timeout]);
      return 'up';
    } catch (error) {
      this.logger.warn({
        message: 'Health check failed',
        dependency,
        error: error instanceof Error ? error.message : String(error),
      });
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}
