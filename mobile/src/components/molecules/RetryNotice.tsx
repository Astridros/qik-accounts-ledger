import { StyleSheet, View } from 'react-native';
import { spacing } from '../../theme';
import { ACTIONS } from '../../utils/labels';
import { Button } from '../atoms/Button';
import { ErrorBanner } from './ErrorBanner';

export interface RetryNoticeProps {
  message: string;
  onRetry: () => void;
}

/** An inline failure with its way out, for part of a screen that could not load. */
export function RetryNotice({ message, onRetry }: RetryNoticeProps) {
  return (
    <View style={styles.notice}>
      <ErrorBanner message={message} />
      <Button title={ACTIONS.retry} variant="secondary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: spacing.sm, paddingVertical: spacing.sm },
});
