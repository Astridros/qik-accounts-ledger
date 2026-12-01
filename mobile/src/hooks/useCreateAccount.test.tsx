import { act, renderHook, waitFor } from '@testing-library/react-native';
import { accountDto } from '../../test/accounts';
import { apolloWrapper } from '../../test/apollo';
import {
  ACCOUNTS_QUERY,
  CREATE_ACCOUNT_MUTATION,
} from '../api/operations/accounts';
import { useAccounts } from './useAccounts';
import { useCreateAccount } from './useCreateAccount';

const EXISTING = accountDto();
const CREATED = accountDto({
  id: '7c1e9b20-3f4d-4a5b-8c6d-0e1f2a3b4c5d',
  accountNumber: '5987654321',
  currency: 'USD',
});

const createMock = (result: object) => ({
  request: {
    query: CREATE_ACCOUNT_MUTATION,
    variables: { input: { type: 'SAVINGS', currency: 'USD' } },
  },
  ...result,
});

// The list and the creation share one cache, as on the accounts screens.
const renderBoth = (mutationResult: object) =>
  renderHook(() => ({ list: useAccounts(), creation: useCreateAccount() }), {
    wrapper: apolloWrapper([
      // Only one answer for the list: a second request would fail the test.
      {
        request: { query: ACCOUNTS_QUERY },
        result: { data: { accounts: [EXISTING] } },
      },
      createMock(mutationResult),
    ]),
  });

describe('useCreateAccount', () => {
  it('appends the new account to the cached list without fetching it again', async () => {
    const { result } = await renderBoth({
      result: { data: { createAccount: CREATED } },
    });
    await waitFor(() => expect(result.current.list.value).toHaveLength(1));

    let created = false;
    await act(async () => {
      created = await result.current.creation.create({
        type: 'SAVINGS',
        currency: 'USD',
      });
    });

    expect(created).toBe(true);
    await waitFor(() =>
      expect(result.current.list.value?.map((a) => a.accountNumber)).toEqual([
        '4123456789',
        '5987654321',
      ]),
    );
  });

  it('reports the failure and leaves the list as it was', async () => {
    const { result } = await renderBoth({
      result: {
        errors: [{ message: 'Limit', extensions: { code: 'CONFLICT' } }],
      },
    });
    await waitFor(() => expect(result.current.list.value).toHaveLength(1));

    let created = true;
    await act(async () => {
      created = await result.current.creation.create({
        type: 'SAVINGS',
        currency: 'USD',
      });
    });

    expect(created).toBe(false);
    expect(result.current.creation.error).not.toBeNull();
    expect(result.current.list.value).toHaveLength(1);
  });
});
