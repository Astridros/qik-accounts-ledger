import { ApolloClient, ApolloLink } from '@apollo/client';
import { Observable } from 'rxjs';
import { accountDto } from '../../test/accounts';
import { AppCache, createAppCache } from './apollo-cache';
import {
  CACHE_STORAGE_KEY,
  createCachePersistence,
  KeyValueStorage,
} from './cache-persistence';
import { ACCOUNT_FIELDS, ACCOUNTS_QUERY } from './operations/accounts';

/** In-memory storage whose saves can be held to reproduce slow writes. */
class FakeStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  private held: (() => void)[] = [];
  holdSaves = false;

  getItem(key: string) {
    return Promise.resolve(this.data.get(key) ?? null);
  }

  setItem(key: string, value: string) {
    const save = () => {
      this.data.set(key, value);
    };
    if (!this.holdSaves) {
      save();
      return Promise.resolve();
    }
    return new Promise<void>((resolve) =>
      this.held.push(() => {
        save();
        resolve();
      }),
    );
  }

  removeItem(key: string) {
    this.data.delete(key);
    return Promise.resolve();
  }

  releaseSaves() {
    this.held.forEach((release) => release());
    this.held = [];
  }

  saved(): string {
    return this.data.get(CACHE_STORAGE_KEY) ?? '';
  }
}

const ACCOUNT = accountDto({ accountNumber: '4123456789' });
const ACCOUNT_REF = { __typename: 'Account', id: ACCOUNT.id };

function writeAccounts(cache: AppCache, accounts = [ACCOUNT]) {
  cache.writeQuery({ query: ACCOUNTS_QUERY, data: { accounts } });
}

describe('createCachePersistence', () => {
  let cache: AppCache;
  let storage: FakeStorage;

  beforeEach(() => {
    jest.useFakeTimers();
    cache = createAppCache();
    storage = new FakeStorage();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const start = () => {
    const persistence = createCachePersistence(cache, storage);
    persistence.resume();
    return persistence;
  };

  const settle = async () => {
    await jest.advanceTimersByTimeAsync(1000);
  };

  describe('saves every way the cache changes', () => {
    it('a network result written by the client', async () => {
      start();
      const link = new ApolloLink(
        () =>
          new Observable((observer) => {
            observer.next({ data: { accounts: [ACCOUNT] } });
            observer.complete();
          }),
      );
      const client = new ApolloClient({ cache, link });

      await client.query({ query: ACCOUNTS_QUERY });
      await settle();

      expect(storage.saved()).toContain('4123456789');
    });

    it('writeQuery', async () => {
      start();

      writeAccounts(cache);
      await settle();

      expect(storage.saved()).toContain('4123456789');
    });

    it('cache.modify', async () => {
      writeAccounts(cache);
      start();

      cache.modify({
        id: cache.identify(ACCOUNT_REF),
        fields: { balance: () => '75.00' },
      });
      await settle();

      expect(storage.saved()).toContain('75.00');
    });

    it('evict', async () => {
      writeAccounts(cache);
      start();

      cache.evict({ id: cache.identify(ACCOUNT_REF) });
      await settle();

      expect(storage.saved()).not.toContain('4123456789');
    });
  });

  it('groups a burst of writes into one save', async () => {
    const setItem = jest.spyOn(storage, 'setItem');
    start();

    writeAccounts(cache);
    writeAccounts(cache, [{ ...ACCOUNT, balance: '10.00' }]);
    writeAccounts(cache, [{ ...ACCOUNT, balance: '20.00' }]);
    await settle();

    expect(setItem).toHaveBeenCalledTimes(1);
    expect(storage.saved()).toContain('20.00');
  });

  it('saves nothing while paused', async () => {
    const persistence = start();
    persistence.pause();

    writeAccounts(cache);
    await settle();

    expect(storage.data.size).toBe(0);
  });

  it('saves what was written while paused once it resumes', async () => {
    const persistence = createCachePersistence(cache, storage);
    writeAccounts(cache);
    await settle();
    expect(storage.data.size).toBe(0);

    persistence.resume();
    await jest.advanceTimersByTimeAsync(400);
    expect(storage.data.size).toBe(0);
    await jest.advanceTimersByTimeAsync(100);

    expect(storage.saved()).toContain('4123456789');
  });

  it('a purge drops the save scheduled by resume', async () => {
    const persistence = createCachePersistence(cache, storage);
    writeAccounts(cache);
    persistence.resume();

    await persistence.purge();
    await settle();

    expect(storage.data.has(CACHE_STORAGE_KEY)).toBe(false);
  });

  it('saves a pending change at once on flush', async () => {
    const persistence = start();
    writeAccounts(cache);

    await persistence.flush();

    expect(storage.saved()).toContain('4123456789');
  });

  it('restores what was saved into the cache', async () => {
    const saved = createAppCache();
    writeAccounts(saved);
    storage.data.set(CACHE_STORAGE_KEY, JSON.stringify(saved.extract()));

    await createCachePersistence(cache, storage).restore();

    expect(
      cache.readFragment({
        fragment: ACCOUNT_FIELDS,
        id: cache.identify(ACCOUNT_REF),
      })?.accountNumber,
    ).toBe('4123456789');
  });

  it.each([
    ['corrupt JSON', '{not json'],
    ['a value that is not a cache', '[1,2,3]'],
  ])('drops %s instead of restoring it', async (_case, value) => {
    storage.data.set(CACHE_STORAGE_KEY, value);

    await createCachePersistence(cache, storage).restore();

    expect(cache.extract()).toEqual({});
    expect(storage.data.has(CACHE_STORAGE_KEY)).toBe(false);
  });

  it('purges the stored cache and drops a save scheduled before', async () => {
    const persistence = start();
    writeAccounts(cache);

    await persistence.purge();
    await settle();

    expect(storage.data.has(CACHE_STORAGE_KEY)).toBe(false);
  });

  it('purges after a save that was already in flight, so it cannot come back', async () => {
    const persistence = start();
    storage.holdSaves = true;
    writeAccounts(cache);
    await jest.advanceTimersByTimeAsync(600);

    const purged = persistence.purge();
    storage.releaseSaves();
    await purged;

    expect(storage.data.has(CACHE_STORAGE_KEY)).toBe(false);
  });
});
