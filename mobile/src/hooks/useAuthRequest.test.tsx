import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ReactNode } from 'react';
import { secureStore, secureStoreMock } from '../../test/secure-store';
import { AuthSession } from '../api/auth-client';
import { ApiError } from '../api/errors';
import { TOKEN_KEY } from '../api/token-storage';
import { SessionProvider } from '../providers/SessionProvider';
import { useAuthRequest } from './useAuthRequest';

const SESSION: AuthSession = {
  accessToken: 'token-123',
  user: { id: 'u1', email: 'ana@example.com', fullName: 'Ana Pérez' },
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <SessionProvider>{children}</SessionProvider>
);

describe('useAuthRequest', () => {
  it('starts the session with the token of a successful request', async () => {
    const request = jest.fn(() => Promise.resolve(SESSION));
    const { result } = await renderHook(() => useAuthRequest(request), {
      wrapper,
    });

    await act(() => result.current.submit({ any: 'input' }));

    expect(secureStore.get(TOKEN_KEY)).toBe('token-123');
    expect(result.current).toMatchObject({ loading: false, error: null });
  });

  it('reports loading while the request is pending', async () => {
    let finish: (session: AuthSession) => void = () => undefined;
    const request = () =>
      new Promise<AuthSession>((resolve) => {
        finish = resolve;
      });
    const { result } = await renderHook(() => useAuthRequest(request), {
      wrapper,
    });

    let pending: Promise<void> = Promise.resolve();
    await act(async () => {
      pending = result.current.submit({});
    });
    expect(result.current.loading).toBe(true);

    await act(async () => {
      finish(SESSION);
      await pending;
    });
    expect(result.current.loading).toBe(false);
  });

  it('exposes the failure as an ApiError and keeps the user signed out', async () => {
    const request = () => Promise.reject(new ApiError('UNAUTHENTICATED'));
    const { result } = await renderHook(() => useAuthRequest(request), {
      wrapper,
    });

    await act(() => result.current.submit({}));

    expect(result.current.error?.code).toBe('UNAUTHENTICATED');
    expect(result.current.loading).toBe(false);
    expect(secureStore.has(TOKEN_KEY)).toBe(false);
  });

  it('reports a token that cannot be stored as a failure', async () => {
    secureStoreMock.setItemAsync.mockRejectedValueOnce(new Error('locked'));
    const { result } = await renderHook(
      () => useAuthRequest(() => Promise.resolve(SESSION)),
      { wrapper },
    );

    await act(() => result.current.submit({}));

    await waitFor(() => expect(result.current.error?.code).toBe('UNKNOWN'));
  });
});
