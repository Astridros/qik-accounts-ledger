import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { BalanceSummary } from '../../domain/balance-summary';
import { colors, radius, spacing } from '../../theme';
import { formatAmount } from '../../utils/format-amount';
import { AppText } from '../atoms/AppText';
import { LabeledValue } from '../molecules/LabeledValue';

export interface BalanceSummaryCardProps {
  summary: BalanceSummary | null;
  loading: boolean;
}

export function BalanceSummaryCard({
  summary,
  loading,
}: BalanceSummaryCardProps) {
  return (
    <View style={styles.card}>
      <AppText variant="subtitle">Resumen</AppText>
      {summary ? (
        <>
          <LabeledValue
            label="Saldo actual"
            value={formatAmount(summary.currentBalance, summary.currency)}
          />
          <LabeledValue
            label="Total de créditos"
            value={formatAmount(summary.totalCredits, summary.currency)}
          />
          <LabeledValue
            label="Total de débitos"
            value={formatAmount(summary.totalDebits, summary.currency)}
          />
          <LabeledValue
            label="Movimientos"
            value={String(summary.transactionCount)}
          />
        </>
      ) : loading ? (
        <ActivityIndicator
          accessibilityLabel="Cargando resumen"
          color={colors.primary}
        />
      ) : (
        <AppText color={colors.textMuted}>Resumen no disponible.</AppText>
      )}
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
});
