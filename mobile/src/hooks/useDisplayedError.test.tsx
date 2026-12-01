import { renderHook } from '@testing-library/react-native';
import { ReactNode } from 'react';
import { setConnection } from '../../test/netinfo';
import { ApiError } from '../api/errors';
import { ConnectivityProvider } from '../providers/ConnectivityProvider';
import { useDisplayedError } from './useDisplayedError';

const wrapper = ({ children }: { children: ReactNode }) => (
  <ConnectivityProvider>{children}</ConnectivityProvider>
);

const shown = (error: unknown) =>
  renderHook(() => useDisplayedError(error), { wrapper });

describe('useDisplayedError', () => {
  it('shows every error while online', async () => {
    const networkError = new ApiError('NETWORK_ERROR');

    const { result } = await shown(networkError);

    expect(result.current).toBe(networkError);
  });

  it('hides a connection error the offline notice already explains', async () => {
    await setConnection(false);

    const { result } = await shown(new ApiError('NETWORK_ERROR'));

    expect(result.current).toBeNull();
  });

  it('still shows any other error while offline', async () => {
    await setConnection(false);
    const notFound = new ApiError('NOT_FOUND');

    const { result } = await shown(notFound);

    expect(result.current).toBe(notFound);
  });
});
