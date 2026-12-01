import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from '../atoms/AppText';

export interface Option<T extends string> {
  value: T;
  label: string;
}

export interface OptionSelectorProps<T extends string> {
  label: string;
  options: readonly Option<T>[];
  selected: T | null;
  onSelect: (value: T) => void;
  hint?: string;
  error?: string;
  disabled?: boolean;
  /** Side by side for short labels; stacked otherwise. */
  layout?: 'row' | 'column';
}

/** Single choice among a few options, exposed to screen readers as a radio group. */
export function OptionSelector<T extends string>({
  label,
  options,
  selected,
  onSelect,
  hint,
  error,
  disabled = false,
  layout = 'column',
}: OptionSelectorProps<T>) {
  const note = error ?? hint;
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View
        accessibilityRole="radiogroup"
        style={[styles.options, layout === 'row' && styles.row]}
      >
        {options.map((option) => {
          const checked = option.value === selected;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onSelect(option.value)}
              style={[
                styles.option,
                layout === 'row' && styles.rowOption,
                checked && styles.checked,
                !!error && styles.invalid,
              ]}
            >
              <AppText
                variant="label"
                color={checked ? colors.onPrimary : colors.text}
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {note ? (
        <AppText
          variant="caption"
          color={error ? colors.danger : colors.textMuted}
        >
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  options: { gap: spacing.sm },
  row: { flexDirection: 'row' },
  rowOption: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.xs },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  checked: { backgroundColor: colors.primary, borderColor: colors.primary },
  invalid: { borderColor: colors.danger },
});
