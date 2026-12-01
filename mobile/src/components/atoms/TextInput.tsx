import {
  TextInput as NativeTextInput,
  StyleSheet,
  TextInputProps as NativeTextInputProps,
} from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';

export interface TextInputProps extends NativeTextInputProps {
  invalid?: boolean;
}

export function TextInput({
  invalid = false,
  editable = true,
  style,
  ...props
}: TextInputProps) {
  return (
    <NativeTextInput
      editable={editable}
      placeholderTextColor={colors.textMuted}
      style={[
        styles.input,
        invalid && styles.invalid,
        !editable && styles.disabled,
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    ...typography.body,
    color: colors.text,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.danger },
  disabled: { color: colors.disabled },
});
