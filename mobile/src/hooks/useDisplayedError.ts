import { toApiError } from '../api/errors';
import { useConnectivity } from './useConnectivity';

/**
 * The error a screen should show next to its data. While offline, a failed
 * refresh is already explained by the offline notice, so it is not repeated.
 */
export function useDisplayedError(error: unknown): unknown {
  const { online } = useConnectivity();
  if (!error || online) return error;
  return toApiError(error).code === 'NETWORK_ERROR' ? null : error;
}
