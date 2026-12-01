import { useContext } from 'react';
import {
  ConnectivityContext,
  ConnectivityContextValue,
} from '../providers/ConnectivityProvider';

export function useConnectivity(): ConnectivityContextValue {
  return useContext(ConnectivityContext);
}
