import Redis from 'ioredis';

interface StoredValue {
  value: string;
  ttlSeconds?: number;
}

/**
 * The few ioredis commands the balance summary cache uses, over a Map. When
 * `down` is true every command rejects like ioredis does without a connection.
 */
export class InMemoryRedis {
  readonly store = new Map<string, StoredValue>();
  down = false;

  get(key: string): Promise<string | null> {
    return this.run(() => this.store.get(key)?.value ?? null);
  }

  set(
    key: string,
    value: string,
    _mode: 'EX',
    ttlSeconds: number,
  ): Promise<'OK'> {
    return this.run(() => {
      this.store.set(key, { value, ttlSeconds });
      return 'OK';
    });
  }

  del(key: string): Promise<number> {
    return this.run(() => (this.store.delete(key) ? 1 : 0));
  }

  asClient(): Redis {
    return this as unknown as Redis;
  }

  private run<T>(command: () => T): Promise<T> {
    return this.down
      ? Promise.reject(new Error('Connection is closed.'))
      : Promise.resolve(command());
  }
}
