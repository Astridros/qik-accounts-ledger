import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from '../atoms/AppText';
import { TextInput, TextInputProps } from '../atoms/TextInput';

export interface FormFieldProps extends Omit<TextInputProps, 'invalid'> {
  label: string;
  /** Guidance shown under the field while it has no error. */
  hint?: string;
  error?: string;
}

export function FormField({
  label,
  hint,
  error,
  ...inputProps
}: FormFieldProps) {
  const note = error ?? hint;
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <TextInput accessibilityLabel={label} invalid={!!error} {...inputProps} />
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
});
