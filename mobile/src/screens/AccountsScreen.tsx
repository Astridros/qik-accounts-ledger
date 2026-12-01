import { StyleSheet, View } from 'react-native';
import { messageFor } from '../api/error-messages';
import { AppText } from '../components/atoms/AppText';
import { Button } from '../components/atoms/Button';
import { ErrorBanner } from '../components/molecules/ErrorBanner';
import { LoadingView } from '../components/molecules/LoadingView';
import { AccountList } from '../components/organisms/AccountList';
import { ErrorView } from '../components/organisms/ErrorView';
import { useAccounts } from '../hooks/useAccounts';
import { useDisplayedError } from '../hooks/useDisplayedError';
import { useMe } from '../hooks/useMe';
import { AccountsScreenProps } from '../navigation/types';
import { spacing } from '../theme';
import { ACTIONS } from '../utils/labels';

export function AccountsScreen({ navigation }: AccountsScreenProps) {
  const {
    value: accounts,
    loading,
    refreshing,
    error,
    refresh,
  } = useAccounts();
  const user = useMe();
  const shownError = useDisplayedError(error);

  if (loading) {
    return <LoadingView />;
  }
  if (!accounts) {
    return <ErrorView message={messageFor(error)} onRetry={refresh} />;
  }

  return (
    <AccountList
      accounts={accounts}
      refreshing={refreshing}
      onRefresh={refresh}
      onSelect={(account) =>
        navigation.navigate('AccountDetail', { accountId: account.id })
      }
      header={
        <View style={styles.header}>
          {user ? (
            <AppText variant="title">Hola, {user.fullName}</AppText>
          ) : null}
          {shownError ? <ErrorBanner message={messageFor(shownError)} /> : null}
          <Button
            title={ACTIONS.newAccount}
            onPress={() => navigation.navigate('NewAccount')}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, paddingBottom: spacing.sm },
});
