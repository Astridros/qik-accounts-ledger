import NetInfo from '@react-native-community/netinfo';
import { createContext, ReactNode, useEffect, useMemo, useState } from 'react';

export interface ConnectivityContextValue {
  online: boolean;
}

export const ConnectivityContext = createContext<ConnectivityContextValue>({
  online: true,
});

/**
 * Whether the device has a network. Only isConnected is used: isInternetReachable
 * asks an outside server and can say "offline" while the local backend answers.
 * An unknown state counts as online; a failed request stays the last defense.
 */
export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  useEffect(
    () =>
      NetInfo.addEventListener((state) => setIsConnected(state.isConnected)),
    [],
  );

  const value = useMemo(
    () => ({ online: isConnected !== false }),
    [isConnected],
  );

  return (
    <ConnectivityContext.Provider value={value}>
      {children}
    </ConnectivityContext.Provider>
  );
}
