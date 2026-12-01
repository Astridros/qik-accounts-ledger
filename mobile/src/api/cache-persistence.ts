import { NormalizedCacheObject } from '@apollo/client';
import { AppCache } from './apollo-cache';

export const CACHE_STORAGE_KEY = 'qik.apolloCache';

// Groups the bursts of writes a screen makes into a single save.
const SAVE_DELAY_MS = 500;

/** The subset of AsyncStorage this needs. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface CachePersistence {
  /** Loads the saved cache into memory; a corrupt value is dropped. */
  restore(): Promise<void>;
  /** Starts saving changes (a session is active), beginning with what is in memory. */
  resume(): void;
  /** Stops saving changes, without touching what is stored. */
  pause(): void;
  /** Saves a pending change now, e.g. before the app goes to background. */
  flush(): Promise<void>;
  /** Deletes the stored cache; no save scheduled before can bring it back. */
  purge(): Promise<void>;
}

function isNormalizedCache(value: unknown): value is NormalizedCacheObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Minimal persistence of the Apollo cache (apollo3-cache-persist only supports
 * Apollo Client 3). Only the cache is stored, never the token.
 */
export function createCachePersistence(
  cache: AppCache,
  storage: KeyValueStorage,
): CachePersistence {
  let active = false;
  // Bumped by every purge: a save scheduled before it is stale and skipped.
  let epoch = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  // One storage operation at a time, so a removal always lands after a save
  // that was already in flight.
  let queue: Promise<void> = Promise.resolve();

  // Persistence is best effort: a failed save or read leaves the app working
  // with its in-memory cache.
  const enqueue = (operation: () => Promise<void>): Promise<void> => {
    queue = queue.then(operation).catch(() => undefined);
    return queue;
  };

  const cancelScheduled = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const save = (scheduledIn: number) =>
    enqueue(async () => {
      if (!active || scheduledIn !== epoch) return;
      await storage.setItem(CACHE_STORAGE_KEY, JSON.stringify(cache.extract()));
    });

  const scheduleSave = () => {
    cancelScheduled();
    const scheduledIn = epoch;
    timer = setTimeout(() => {
      timer = null;
      void save(scheduledIn);
    }, SAVE_DELAY_MS);
  };

  cache.onChange(() => {
    if (active) scheduleSave();
  });

  return {
    restore: () =>
      enqueue(async () => {
        const saved = await storage.getItem(CACHE_STORAGE_KEY);
        if (saved === null) return;
        try {
          const data: unknown = JSON.parse(saved);
          if (!isNormalizedCache(data)) throw new TypeError('Not a cache');
          cache.restore(data);
        } catch {
          await storage.removeItem(CACHE_STORAGE_KEY);
        }
      }),
    resume: () => {
      active = true;
      // Queries may have written while paused (a new sign-in shows its
      // screens before the purge ends); those changes must be saved too.
      scheduleSave();
    },
    pause: () => {
      active = false;
      cancelScheduled();
    },
    flush: () => {
      if (!timer) return queue;
      cancelScheduled();
      return save(epoch);
    },
    purge: () => {
      active = false;
      cancelScheduled();
      epoch += 1;
      return enqueue(() => storage.removeItem(CACHE_STORAGE_KEY));
    },
  };
}
