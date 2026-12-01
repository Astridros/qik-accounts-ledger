import { StyleSheet, View } from 'react-native';
import { Currency } from '../../domain/account';
import { Transaction } from '../../domain/transaction';
import { colors, spacing } from '../../theme';
import { formatAmount } from '../../utils/format-amount';
import { formatDateTime } from '../../utils/format-date';
import { TRANSACTION_TYPE_LABELS } from '../../utils/labels';
import { AppText } from '../atoms/AppText';

export interface TransactionRowProps {
  transaction: Transaction;
  /** The account's currency: every amount of a transaction is in it. */
  currency: Currency;
}

const NO_DESCRIPTION = 'Sin descripción';

/** One movement; the type is written out, never told by color alone. */
export function TransactionRow({ transaction, currency }: TransactionRowProps) {
  const type = TRANSACTION_TYPE_LABELS[transaction.type];
  const amount = formatAmount(transaction.amount, currency);
  const balance = formatAmount(transaction.balanceAfter, currency);
  const description = transaction.description ?? NO_DESCRIPTION;
  const date = formatDateTime(transaction.createdAt);
  const isCredit = transaction.type === 'CREDIT';

  return (
    <View
      accessible
      accessibilityLabel={`${type} de ${amount}, ${description}, ${date}, saldo ${balance}`}
      style={styles.row}
    >
      <View style={styles.line}>
        <AppText variant="label">{type}</AppText>
        <AppText
          variant="label"
          color={isCredit ? colors.success : colors.danger}
        >
          {`${isCredit ? '+' : '−'}${amount}`}
        </AppText>
      </View>
      <AppText color={colors.textMuted}>{description}</AppText>
      <View style={styles.line}>
        <AppText variant="caption" color={colors.textMuted}>
          {date}
        </AppText>
        <AppText variant="caption">Saldo: {balance}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
});
