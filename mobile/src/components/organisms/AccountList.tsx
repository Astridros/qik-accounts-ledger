import { ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Account } from '../../domain/account';
import { colors, spacing } from '../../theme';
import { ACTIONS } from '../../utils/labels';
import { AppText } from '../atoms/AppText';
import { AccountCard } from '../molecules/AccountCard';

export interface AccountListProps {
  accounts: Account[];
  refreshing: boolean;
  onRefresh: () => void;
  onSelect: (account: Account) => void;
  /** Rendered above the accounts (greeting, actions, errors). */
  header: ReactElement;
}

function EmptyAccounts() {
  return (
    <View style={styles.empty}>
      <AppText variant="subtitle">Aún no tienes cuentas</AppText>
      <AppText color={colors.textMuted}>
        Abre la primera con «{ACTIONS.newAccount}».
      </AppText>
    </View>
  );
}

export function AccountList({
  accounts,
  refreshing,
  onRefresh,
  onSelect,
  header,
}: AccountListProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <FlatList
        data={accounts}
        keyExtractor={(account) => account.id}
        renderItem={({ item }) => (
          <AccountCard account={item} onPress={() => onSelect(item)} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={EmptyAccounts}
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
  content: { padding: spacing.lg, gap: spacing.md },
  empty: { gap: spacing.xs, paddingVertical: spacing.lg },
});
