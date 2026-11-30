import { Pressable, StyleSheet, View } from 'react-native';
import { Account } from '../../domain/account';
import { colors, radius, spacing } from '../../theme';
import { formatAmount } from '../../utils/format-amount';
import { ACCOUNT_TYPE_LABELS } from '../../utils/labels';
import { AppText } from '../atoms/AppText';

export interface AccountCardProps {
  account: Account;
  onPress: () => void;
}

export function AccountCard({ account, onPress }: AccountCardProps) {
  const type = ACCOUNT_TYPE_LABELS[account.type];
  const balance = formatAmount(account.balance, account.currency);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Cuenta ${type} ${account.accountNumber}, ${account.currency}, saldo ${balance}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <AppText variant="label">{type}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {account.currency}
        </AppText>
      </View>
      <AppText color={colors.textMuted}>{account.accountNumber}</AppText>
      <AppText variant="subtitle">{balance}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { backgroundColor: colors.background },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
