import { ReactElement } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Currency } from '../../domain/account';
import { Transaction } from '../../domain/transaction';
import { colors, spacing } from '../../theme';
import { AppText } from '../atoms/AppText';
import { RetryNotice } from '../molecules/RetryNotice';
import { TransactionRow } from '../molecules/TransactionRow';

const LIST_FAILED = 'No se pudieron cargar los movimientos.';

export interface TransactionListProps {
  /** Null while the first page loads or when it failed. */
  transactions: Transaction[] | null;
  currency: Currency;
  /** Account, summary, actions and filters, scrolled together with the list. */
  header: ReactElement;
  loading: boolean;
  /** The first page failed; the screen explains why, the list offers a retry. */
  failed: boolean;
  emptyText: string;
  refreshing: boolean;
  onRefresh: () => void;
  onEndReached: () => void;
  loadingMore: boolean;
  /** Failure loading the next page, already in Spanish. */
  loadMoreErrorMessage?: string;
  onRetry: () => void;
  onRetryMore: () => void;
}

export function TransactionList({
  transactions,
  currency,
  header,
  loading,
  failed,
  emptyText,
  refreshing,
  onRefresh,
  onEndReached,
  loadingMore,
  loadMoreErrorMessage,
  onRetry,
  onRetryMore,
}: TransactionListProps) {
  const empty = loading ? (
    <ActivityIndicator
      accessibilityLabel="Cargando movimientos"
      color={colors.primary}
    />
  ) : failed ? (
    <RetryNotice message={LIST_FAILED} onRetry={onRetry} />
  ) : (
    <AppText color={colors.textMuted}>{emptyText}</AppText>
  );

  const footer = loadingMore ? (
    <ActivityIndicator
      accessibilityLabel="Cargando más movimientos"
      color={colors.primary}
    />
  ) : loadMoreErrorMessage ? (
    <RetryNotice message={loadMoreErrorMessage} onRetry={onRetryMore} />
  ) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <FlatList
        testID="transaction-list"
        data={transactions ?? []}
        keyExtractor={(transaction) => transaction.id}
        renderItem={({ item }) => (
          <TransactionRow transaction={item} currency={currency} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={<View style={styles.empty}>{empty}</View>}
        ListFooterComponent={footer ?? undefined}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.content}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
  empty: { paddingVertical: spacing.lg },
});
