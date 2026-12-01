import { useContext } from 'react';
import {
  SessionContext,
  SessionContextValue,
} from '../providers/SessionProvider';

export function useSession(): SessionContextValue {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return session;
}
