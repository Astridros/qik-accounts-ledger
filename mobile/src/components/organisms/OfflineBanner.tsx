import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OFFLINE_NOTICE } from '../../api/error-messages';
import { useConnectivity } from '../../hooks/useConnectivity';
import { colors, spacing } from '../../theme';
import { AppText } from '../atoms/AppText';

/** Notice at the foot of the signed-in screens while there is no network. */
export function OfflineBanner() {
  const { online } = useConnectivity();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (online) {
      opacity.setValue(0);
      return;
    }
    Animated.timing(opacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [online, opacity]);

  if (online) {
    return null;
  }
  return (
    <Animated.View style={{ opacity }}>
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        style={styles.banner}
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        <AppText variant="label" color={colors.onPrimary}>
          {OFFLINE_NOTICE}
        </AppText>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    backgroundColor: colors.text,
  },
});
