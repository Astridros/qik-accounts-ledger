import { StyleSheet, View } from 'react-native';
import { messageFor } from '../api/error-messages';
import { AppText } from '../components/atoms/AppText';
import { Button } from '../components/atoms/Button';
import { LoadingView } from '../components/molecules/LoadingView';
import { ErrorView } from '../components/organisms/ErrorView';
import { ScreenContainer } from '../components/organisms/ScreenContainer';
import { useMe } from '../hooks/useMe';
import { useSession } from '../hooks/useSession';
import { colors, spacing } from '../theme';

export function HomeScreen() {
  const { user, loading, error, refetch } = useMe();
  const { signOut } = useSession();

  if (loading) {
    return <LoadingView />;
  }
  if (error || !user) {
    return <ErrorView message={messageFor(error)} onRetry={refetch} />;
  }

  return (
    <ScreenContainer>
      <View style={styles.greeting}>
        <AppText variant="title">Hola, {user.fullName}</AppText>
        <AppText color={colors.textMuted}>{user.email}</AppText>
      </View>
      <Button
        title="Cerrar sesión"
        variant="secondary"
        onPress={() => void signOut()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  greeting: { gap: spacing.xs },
});
