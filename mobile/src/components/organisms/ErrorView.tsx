import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { ACTIONS } from '../../utils/labels';
import { Button } from '../atoms/Button';
import { ErrorBanner } from '../molecules/ErrorBanner';

export interface ErrorViewProps {
  message: string;
  onRetry: () => void;
}

/** Full-screen failure with a way out, used when a screen cannot load its data. */
export function ErrorView({ message, onRetry }: ErrorViewProps) {
  return (
    <View style={styles.container}>
      <ErrorBanner message={message} />
      <Button title={ACTIONS.retry} variant="secondary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
});
