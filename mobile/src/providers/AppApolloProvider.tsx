import { ApolloProvider } from '@apollo/client/react';
import { ReactNode, useEffect, useState } from 'react';
import { createApolloClient } from '../api/apollo-client';
import { useSession } from '../hooks/useSession';

export function AppApolloProvider({ children }: { children: ReactNode }) {
  const { status, getToken, signOut } = useSession();
  const [client] = useState(() =>
    createApolloClient({
      getToken,
      onUnauthenticated: () => void signOut(),
    }),
  );

  // Nothing of the previous user may survive in the cache after signing out.
  useEffect(() => {
    if (status === 'signedOut') {
      void client.clearStore();
    }
  }, [client, status]);

  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
