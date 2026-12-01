import { StyleSheet, View } from 'react-native';
import { Account } from '../../domain/account';
import { colors, radius, spacing } from '../../theme';
import { formatAmount } from '../../utils/format-amount';
import { formatDate } from '../../utils/format-date';
import { ACCOUNT_TYPE_LABELS, CURRENCY_LABELS } from '../../utils/labels';
import { AppText } from '../atoms/AppText';
import { LabeledValue } from '../molecules/LabeledValue';

export function AccountDetails({ account }: { account: Account }) {
  return (
    <View style={styles.card}>
      <View accessible style={styles.balance}>
        <AppText color={colors.textMuted}>Saldo disponible</AppText>
        <AppText variant="title">
          {formatAmount(account.balance, account.currency)}
        </AppText>
      </View>
      <LabeledValue label="Número" value={account.accountNumber} />
      <LabeledValue label="Tipo" value={ACCOUNT_TYPE_LABELS[account.type]} />
      <LabeledValue label="Moneda" value={CURRENCY_LABELS[account.currency]} />
      <LabeledValue label="Abierta el" value={formatDate(account.createdAt)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  balance: { gap: spacing.xs, paddingBottom: spacing.sm },
});
