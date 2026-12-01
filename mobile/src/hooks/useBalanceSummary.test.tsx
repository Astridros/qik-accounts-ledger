import { renderHook, waitFor } from '@testing-library/react-native';
import { summaryDto } from '../../test/accounts';
import { apolloWrapper } from '../../test/apollo';
import { messageFor } from '../api/error-messages';
import { BALANCE_SUMMARY_QUERY } from '../api/operations/accounts';
import { useBalanceSummary } from './useBalanceSummary';

const ACCOUNT_ID = summaryDto().accountId;
const request = {
  query: BALANCE_SUMMARY_QUERY,
  variables: { accountId: ACCOUNT_ID },
};

describe('useBalanceSummary', () => {
  it('returns the summary of the account', async () => {
    const { result } = await renderHook(() => useBalanceSummary(ACCOUNT_ID), {
      wrapper: apolloWrapper([
        {
          request,
          result: {
            data: {
              balanceSummary: summaryDto({
                currentBalance: '60.00',
                totalCredits: '100.00',
                totalDebits: '40.00',
                transactionCount: 2,
              }),
            },
          },
        },
      ]),
    });

    await waitFor(() =>
      expect(result.current.value).toEqual({
        accountId: ACCOUNT_ID,
        currency: 'DOP',
        currentBalance: '60.00',
        totalCredits: '100.00',
        totalDebits: '40.00',
        transactionCount: 2,
      }),
    );
  });

  it('reports an account of another user as not found', async () => {
    const { result } = await renderHook(() => useBalanceSummary(ACCOUNT_ID), {
      wrapper: apolloWrapper([
        {
          request,
          result: {
            errors: [
              {
                message: 'Account not found',
                extensions: { code: 'NOT_FOUND' },
              },
            ],
          },
        },
      ]),
    });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(messageFor(result.current.error, 'account')).toBe(
      'No encontramos esta cuenta.',
    );
  });
});
