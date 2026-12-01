import { ApolloProvider } from '@apollo/client/react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createAppCache } from '../api/apollo-cache';
import { createApolloClient } from '../api/apollo-client';
import { createCachePersistence } from '../api/cache-persistence';
import { useConnectivity } from '../hooks/useConnectivity';
import { useSession } from '../hooks/useSession';
import { SessionStatus } from './SessionProvider';

/**
 * False until the first signed-in session of this launch has its cache ready.
 * Later sign-ins do not wait: they start from the cache emptied at sign-out.
 */
export const CacheRestoredContext = createContext(false);

export function AppApolloProvider({ children }: { children: ReactNode }) {
  const { status, getToken, signOut } = useSession();
  const { online } = useConnectivity();
  const [{ client, persistence }] = useState(() => {
    const cache = createAppCache();
    return {
      client: createApolloClient({
        cache,
        getToken,
        onUnauthenticated: () => void signOut(),
      }),
      persistence: createCachePersistence(cache, AsyncStorage),
    };
  });
  const [cacheReady, setCacheReady] = useState(false);
  const previousStatus = useRef<SessionStatus>(status);

  useEffect(() => {
    const before = previousStatus.current;
    previousStatus.current = status;

    if (status === 'signedIn') {
      let current = true;
      // Only a session reopened with its stored token gets its cache back; a
      // new sign-in starts empty even if something was left in storage.
      const prepare =
        before === 'restoring' ? persistence.restore() : persistence.purge();
      void prepare.then(() => {
        if (!current) return;
        persistence.resume();
        setCacheReady(true);
      });
      return () => {
        current = false;
      };
    }

    if (status === 'signedOut') {
      // Manual or after UNAUTHENTICATED: nothing of this user may survive,
      // neither on the device nor in memory.
      persistence.pause();
      void persistence.purge();
      void client.clearStore();
    }
    return undefined;
  }, [client, persistence, status]);

  // The app may be closed from the recent apps right after a write.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void persistence.flush();
    });
    return () => subscription.remove();
  }, [persistence]);

  // A save scheduled before an unmount (a reload) must not run afterwards.
  useEffect(() => () => persistence.pause(), [persistence]);

  const wasOnline = useRef(online);
  useEffect(() => {
    if (online && !wasOnline.current && status === 'signedIn') {
      void client.refetchQueries({ include: 'active' }).catch(() => undefined);
    }
    wasOnline.current = online;
  }, [client, online, status]);

  return (
    <ApolloProvider client={client}>
      <CacheRestoredContext.Provider value={cacheReady}>
        {children}
      </CacheRestoredContext.Provider>
    </ApolloProvider>
  );
}
