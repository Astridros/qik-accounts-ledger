import { StyleSheet, View } from 'react-native';
import { amountFromInput } from '../../domain/amount';
import { TRANSACTION_TYPES } from '../../domain/transaction';
import { NewTransactionInput } from '../../hooks/useCreateTransaction';
import { useForm } from '../../hooks/useForm';
import { spacing } from '../../theme';
import { ACTIONS, TRANSACTION_TYPE_LABELS } from '../../utils/labels';
import {
  NewTransactionValues,
  TRANSACTION_DESCRIPTION_MAX_LENGTH,
  validateNewTransaction,
} from '../../utils/validation';
import { Button } from '../atoms/Button';
import { ErrorBanner } from '../molecules/ErrorBanner';
import { FormField } from '../molecules/FormField';
import { OptionSelector } from '../molecules/OptionSelector';

export interface NewTransactionFormProps {
  onSubmit: (input: NewTransactionInput) => void;
  loading: boolean;
  /** Message of the last failed attempt, already in Spanish. */
  errorMessage?: string;
  /** Why it cannot be sent right now (e.g. offline); blocks the button. */
  blockedReason?: string;
}

const TYPE_OPTIONS = TRANSACTION_TYPES.map((value) => ({
  value,
  label: TRANSACTION_TYPE_LABELS[value],
}));

const INITIAL_VALUES: NewTransactionValues = {
  type: null,
  amount: '',
  description: '',
};

export function NewTransactionForm({
  onSubmit,
  loading,
  errorMessage,
  blockedReason,
}: NewTransactionFormProps) {
  const { values, errors, setField, handleSubmit } = useForm(
    INITIAL_VALUES,
    validateNewTransaction,
  );

  // Sent normalized: "1500" goes as "1500.00" and a blank description as none.
  const submit = handleSubmit((valid) => {
    if (!valid.type) return;
    const description = valid.description.trim();
    onSubmit({
      type: valid.type,
      amount: amountFromInput(valid.amount),
      description: description || null,
    });
  });

  // Being offline matters more than how the last attempt went.
  const notice = blockedReason ?? errorMessage;

  return (
    <View style={styles.form}>
      {notice ? <ErrorBanner message={notice} /> : null}
      <OptionSelector
        label="Tipo de transacción"
        layout="row"
        options={TYPE_OPTIONS}
        selected={values.type}
        onSelect={setField('type')}
        error={errors.type}
        disabled={loading}
      />
      <FormField
        label="Monto"
        value={values.amount}
        onChangeText={setField('amount')}
        error={errors.amount}
        hint="Ejemplo: 1500.00"
        editable={!loading}
        keyboardType="decimal-pad"
      />
      <FormField
        label="Descripción (opcional)"
        value={values.description}
        onChangeText={setField('description')}
        error={errors.description}
        hint={`Hasta ${TRANSACTION_DESCRIPTION_MAX_LENGTH} caracteres.`}
        editable={!loading}
        maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH}
      />
      <Button
        title={ACTIONS.recordTransaction}
        onPress={submit}
        loading={loading}
        disabled={!!blockedReason}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
