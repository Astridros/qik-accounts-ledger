import { RefreshControl } from 'react-native';
import { messageFor } from '../api/error-messages';
import { ErrorBanner } from '../components/molecules/ErrorBanner';
import { LoadingView } from '../components/molecules/LoadingView';
import { AccountDetails } from '../components/organisms/AccountDetails';
import { BalanceSummaryCard } from '../components/organisms/BalanceSummaryCard';
import { ErrorView } from '../components/organisms/ErrorView';
import { ScreenContainer } from '../components/organisms/ScreenContainer';
import { useAccount } from '../hooks/useAccount';
import { useBalanceSummary } from '../hooks/useBalanceSummary';
import { AccountDetailScreenProps } from '../navigation/types';

export function AccountDetailScreen({ route }: AccountDetailScreenProps) {
  const { accountId } = route.params;
  const account = useAccount(accountId);
  const summary = useBalanceSummary(accountId);
  const refresh = () => {
    account.refresh();
    summary.refresh();
  };

  if (account.loading) {
    return <LoadingView />;
  }
  if (!account.value) {
    return (
      <ErrorView
        message={messageFor(account.error, 'account')}
        onRetry={refresh}
      />
    );
  }

  const failure = account.error ?? summary.error;
  return (
    <ScreenContainer
      refreshControl={
        <RefreshControl
          refreshing={account.refreshing || summary.refreshing}
          onRefresh={refresh}
        />
      }
    >
      {failure ? (
        <ErrorBanner message={messageFor(failure, 'account')} />
      ) : null}
      <AccountDetails account={account.value} />
      <BalanceSummaryCard summary={summary.value} loading={summary.loading} />
    </ScreenContainer>
  );
}
