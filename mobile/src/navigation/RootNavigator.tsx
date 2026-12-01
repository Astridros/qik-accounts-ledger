import { StyleSheet, View } from 'react-native';
import { LoadingView } from '../components/molecules/LoadingView';
import { OfflineBanner } from '../components/organisms/OfflineBanner';
import { useCacheRestored } from '../hooks/useCacheRestored';
import { useSession } from '../hooks/useSession';
import { AuthStack } from './AuthStack';
import { MainStack } from './MainStack';

/**
 * Switches stacks on its own when the session starts or ends. The signed-in
 * screens wait for their cache, so a reopened app shows its last data at once.
 */
export function RootNavigator() {
  const { status } = useSession();
  const cacheRestored = useCacheRestored();

  if (status === 'restoring' || (status === 'signedIn' && !cacheRestored)) {
    return <LoadingView />;
  }
  if (status === 'signedOut') {
    return <AuthStack />;
  }
  return (
    <View style={styles.flex}>
      <MainStack />
      <OfflineBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
