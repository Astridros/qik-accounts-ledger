import { StyleSheet, Text, TextProps } from 'react-native';
import { colors, typography, TypographyVariant } from '../../theme';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: string;
}

export function AppText({
  variant = 'body',
  color = colors.text,
  style,
  ...props
}: AppTextProps) {
  return (
    <Text
      style={StyleSheet.flatten([typography[variant], { color }, style])}
      {...props}
    />
  );
}
