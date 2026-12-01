import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { messageFor } from '../api/error-messages';
import {
  hasFilters,
  NO_FILTERS,
  TransactionFilters as Filters,
} from '../api/transaction-filter';
import { Button } from '../components/atoms/Button';
import { ErrorBanner } from '../components/molecules/ErrorBanner';
import { LoadingView } from '../components/molecules/LoadingView';
import { AccountDetails } from '../components/organisms/AccountDetails';
import { BalanceSummaryCard } from '../components/organisms/BalanceSummaryCard';
import { ErrorView } from '../components/organisms/ErrorView';
import { TransactionFilters } from '../components/organisms/TransactionFilters';
import { TransactionList } from '../components/organisms/TransactionList';
import { useAccount } from '../hooks/useAccount';
import { useBalanceSummary } from '../hooks/useBalanceSummary';
import { useDisplayedError } from '../hooks/useDisplayedError';
import { useTransactions } from '../hooks/useTransactions';
import { AccountDetailScreenProps } from '../navigation/types';
import { spacing } from '../theme';
import { ACTIONS } from '../utils/labels';

/**
 * The account, its summary and its movements in one list: one scroll and one
 * pull-to-refresh keep the balance and its history (balanceAfter) together.
 */
export function AccountDetailScreen({
  route,
  navigation,
}: AccountDetailScreenProps) {
  const { accountId } = route.params;
  const account = useAccount(accountId);
  const summary = useBalanceSummary(accountId);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const movements = useTransactions(accountId, filters);
  // One explanation per screen, whatever part failed; the list only offers its retry.
  const failure = useDisplayedError(
    account.error ?? summary.error ?? movements.error,
  );

  const refresh = () => {
    account.refresh();
    summary.refresh();
    movements.refresh();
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

  return (
    <TransactionList
      transactions={movements.transactions}
      currency={account.value.currency}
      header={
        <View style={styles.header}>
          {failure ? (
            <ErrorBanner message={messageFor(failure, 'account')} />
          ) : null}
          <AccountDetails account={account.value} />
          <BalanceSummaryCard
            summary={summary.value}
            loading={summary.loading}
          />
          <Button
            title={ACTIONS.newTransaction}
            onPress={() => navigation.navigate('NewTransaction', { accountId })}
          />
          <TransactionFilters value={filters} onChange={setFilters} />
        </View>
      }
      loading={movements.loading}
      failed={!!movements.error && !movements.transactions}
      emptyText={
        hasFilters(filters)
          ? 'No hay movimientos con estos filtros.'
          : 'Aún no hay movimientos.'
      }
      refreshing={
        account.refreshing || summary.refreshing || movements.refreshing
      }
      onRefresh={refresh}
      onEndReached={movements.loadMore}
      loadingMore={movements.loadingMore}
      loadMoreErrorMessage={
        movements.loadMoreError
          ? messageFor(movements.loadMoreError)
          : undefined
      }
      onRetry={movements.refresh}
      onRetryMore={movements.loadMore}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg, paddingBottom: spacing.md },
});
