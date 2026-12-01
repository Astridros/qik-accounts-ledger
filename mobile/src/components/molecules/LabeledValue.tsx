import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from '../atoms/AppText';

export interface LabeledValueProps {
  label: string;
  value: string;
}

/** A "label: value" row read by screen readers as one sentence. */
export function LabeledValue({ label, value }: LabeledValueProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={styles.row}
    >
      <AppText color={colors.textMuted}>{label}</AppText>
      <AppText variant="label">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
});
