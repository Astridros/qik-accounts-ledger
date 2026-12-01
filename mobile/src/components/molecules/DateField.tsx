import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { formatDate } from '../../utils/format-date';
import { ACTIONS } from '../../utils/labels';
import { AppText } from '../atoms/AppText';
import { Button } from '../atoms/Button';

export interface DateFieldProps {
  label: string;
  value: Date | null;
  onChange: (value: Date | null) => void;
  error?: string;
}

const ANY_DATE = 'Cualquier fecha';

/** A day picked in the device's time zone, with the system date dialog. */
export function DateField({ label, value, onChange, error }: DateFieldProps) {
  const [picking, setPicking] = useState(false);

  // Android shows the picker as a dialog and calls back once, on set or dismiss.
  const handlePick = (event: DateTimePickerEvent, picked?: Date) => {
    setPicking(false);
    if (event.type === 'set' && picked) {
      onChange(picked);
    }
  };

  const shown = value ? formatDate(value) : ANY_DATE;
  return (
    <View style={styles.field}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${shown}`}
          onPress={() => setPicking(true)}
          style={[styles.input, !!error && styles.invalid]}
        >
          <AppText variant="caption" color={colors.textMuted}>
            {label}
          </AppText>
          <AppText>{shown}</AppText>
        </Pressable>
        {value ? (
          <Button
            title={ACTIONS.clear}
            variant="link"
            onPress={() => onChange(null)}
          />
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
      {picking ? (
        <DateTimePicker
          mode="date"
          value={value ?? new Date()}
          maximumDate={new Date()}
          onChange={handlePick}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.danger },
});
