import {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { tokenStorage } from '../api/token-storage';

export type SessionStatus = 'restoring' | 'signedOut' | 'signedIn';

export interface SessionContextValue {
  status: SessionStatus;
  /** Current token, read by the API links on every request. */
  getToken: () => string | null;
  signIn: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('restoring');
  // A ref, not state: links read it synchronously, before any re-render lands.
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    tokenStorage
      .read()
      .catch(() => null)
      .then((token) => {
        if (!active) return;
        tokenRef.current = token;
        setStatus(token ? 'signedIn' : 'signedOut');
      });
    return () => {
      active = false;
    };
  }, []);

  const getToken = useCallback(() => tokenRef.current, []);

  const signIn = useCallback(async (token: string) => {
    await tokenStorage.save(token);
    tokenRef.current = token;
    setStatus('signedIn');
  }, []);

  // Never throws: the session ends in memory even if the device storage fails,
  // and the backend still rejects the token once it expires.
  const signOut = useCallback(async () => {
    tokenRef.current = null;
    setStatus('signedOut');
    await tokenStorage.clear().catch(() => undefined);
  }, []);

  const value = useMemo(
    () => ({ status, getToken, signIn, signOut }),
    [status, getToken, signIn, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}
