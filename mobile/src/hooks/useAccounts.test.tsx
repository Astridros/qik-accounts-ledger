import { act, renderHook, waitFor } from '@testing-library/react-native';
import { accountDto } from '../../test/accounts';
import { apolloWrapper, held, Mocks } from '../../test/apollo';
import { ApiError } from '../api/errors';
import { ACCOUNTS_QUERY } from '../api/operations/accounts';
import { useAccounts } from './useAccounts';

const accountsAnswer = (accounts: unknown[]) => ({
  request: { query: ACCOUNTS_QUERY },
  result: { data: { accounts } },
});

const renderAccounts = (mocks: Mocks) =>
  renderHook(() => useAccounts(), { wrapper: apolloWrapper(mocks) });

describe('useAccounts', () => {
  it('is loading until the accounts arrive, mapped to the domain', async () => {
    const answer = held(accountsAnswer([accountDto()]));
    const { result } = await renderAccounts([answer]);

    expect(result.current).toMatchObject({ loading: true, value: null });
    answer.release();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.value).toEqual([
      expect.objectContaining({
        accountNumber: '4123456789',
        balance: '0.00',
        createdAt: new Date('2026-11-30T15:00:00.000Z'),
      }),
    ]);
    expect(result.current.error).toBeNull();
  });

  it('returns an empty list for a user without accounts', async () => {
    const { result } = await renderAccounts([accountsAnswer([])]);

    await waitFor(() => expect(result.current.value).toEqual([]));
  });

  it('exposes a failure without data', async () => {
    const { result } = await renderAccounts([
      {
        request: { query: ACCOUNTS_QUERY },
        error: new ApiError('NETWORK_ERROR'),
      },
    ]);

    await waitFor(() =>
      expect(result.current.error).toMatchObject({ code: 'NETWORK_ERROR' }),
    );
    expect(result.current).toMatchObject({ loading: false, value: null });
  });

  it('treats an account outside the contract as an error, not a crash', async () => {
    const { result } = await renderAccounts([
      accountsAnswer([accountDto({ balance: '12' })]),
    ]);

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.value).toBeNull();
  });

  it('refreshes from the server and keeps the list while refreshing', async () => {
    const refreshed = held(accountsAnswer([accountDto({ balance: '25.00' })]));
    const { result } = await renderAccounts([
      accountsAnswer([accountDto()]),
      refreshed,
    ]);
    await waitFor(() => expect(result.current.value).toHaveLength(1));

    await act(async () => result.current.refresh());

    expect(result.current.refreshing).toBe(true);
    expect(result.current.value?.[0]?.balance).toBe('0.00');
    refreshed.release();
    await waitFor(() =>
      expect(result.current.value?.[0]?.balance).toBe('25.00'),
    );
    expect(result.current.refreshing).toBe(false);
  });
});
