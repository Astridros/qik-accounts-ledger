import { useContext } from 'react';
import { CacheRestoredContext } from '../providers/AppApolloProvider';

/** True once a signed-in session has its cache ready to render from. */
export function useCacheRestored(): boolean {
  return useContext(CacheRestoredContext);
}
