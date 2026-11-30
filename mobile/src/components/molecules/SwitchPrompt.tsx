import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from '../atoms/AppText';
import { Button } from '../atoms/Button';

export interface SwitchPromptProps {
  question: string;
  /** Named exactly like the action on its own screen. */
  action: string;
  onPress: () => void;
  disabled?: boolean;
}

/** "Already have a user? Sign in": a short question and the action it leads to. */
export function SwitchPrompt({
  question,
  action,
  onPress,
  disabled,
}: SwitchPromptProps) {
  return (
    <View style={styles.row}>
      <AppText color={colors.textMuted}>{question}</AppText>
      <Button
        title={action}
        variant="link"
        disabled={disabled}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: spacing.xs },
});
