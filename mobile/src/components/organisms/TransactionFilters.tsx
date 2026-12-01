import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TransactionFilters as Filters } from '../../api/transaction-filter';
import { TRANSACTION_TYPES, TransactionType } from '../../domain/transaction';
import { spacing } from '../../theme';
import { TRANSACTION_FILTER_LABELS } from '../../utils/labels';
import { dateRangeError } from '../../utils/validation';
import { AppText } from '../atoms/AppText';
import { DateField } from '../molecules/DateField';
import { OptionSelector } from '../molecules/OptionSelector';

export interface TransactionFiltersProps {
  /** The filters applied to the list. */
  value: Filters;
  onChange: (filters: Filters) => void;
}

type TypeOption = TransactionType | 'ALL';

const TYPE_OPTIONS = (['ALL', ...TRANSACTION_TYPES] as const).map((value) => ({
  value,
  label: TRANSACTION_FILTER_LABELS[value],
}));

/**
 * Type and date range of the movement list. A range with "from" after "to" is
 * shown with its error and not applied, so the list keeps the last valid one.
 */
export function TransactionFilters({
  value,
  onChange,
}: TransactionFiltersProps) {
  const [dates, setDates] = useState({ from: value.from, to: value.to });
  const rangeError = dateRangeError(dates.from, dates.to);

  const changeDates = (next: { from: Date | null; to: Date | null }) => {
    setDates(next);
    if (!dateRangeError(next.from, next.to)) {
      onChange({ ...value, ...next });
    }
  };

  return (
    <View style={styles.filters}>
      <AppText variant="subtitle">Movimientos</AppText>
      <OptionSelector<TypeOption>
        label="Tipo"
        layout="row"
        options={TYPE_OPTIONS}
        selected={value.type ?? 'ALL'}
        onSelect={(type) =>
          onChange({ ...value, type: type === 'ALL' ? null : type })
        }
      />
      <DateField
        label="Desde"
        value={dates.from}
        onChange={(from) => changeDates({ ...dates, from })}
      />
      <DateField
        label="Hasta"
        value={dates.to}
        onChange={(to) => changeDates({ ...dates, to })}
        error={rangeError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.sm },
});
