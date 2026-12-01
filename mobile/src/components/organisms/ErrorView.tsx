import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { RetryNotice, RetryNoticeProps } from '../molecules/RetryNotice';

/** Full-screen failure with a way out, used when a screen cannot load its data. */
export function ErrorView(props: RetryNoticeProps) {
  return (
    <View style={styles.container}>
      <RetryNotice {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
});
