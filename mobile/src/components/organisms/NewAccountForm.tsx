import { StyleSheet, View } from 'react-native';
import { ACCOUNT_TYPES, CURRENCIES } from '../../domain/account';
import { CreateAccountInput } from '../../hooks/useCreateAccount';
import { useForm } from '../../hooks/useForm';
import { spacing } from '../../theme';
import {
  ACCOUNT_TYPE_LABELS,
  ACTIONS,
  CURRENCY_LABELS,
} from '../../utils/labels';
import { NewAccountValues, validateNewAccount } from '../../utils/validation';
import { Button } from '../atoms/Button';
import { ErrorBanner } from '../molecules/ErrorBanner';
import { OptionSelector } from '../molecules/OptionSelector';

export interface NewAccountFormProps {
  onSubmit: (input: CreateAccountInput) => void;
  loading: boolean;
  /** Message of the last failed attempt, already in Spanish. */
  errorMessage?: string;
}

const TYPE_OPTIONS = ACCOUNT_TYPES.map((value) => ({
  value,
  label: ACCOUNT_TYPE_LABELS[value],
}));

const CURRENCY_OPTIONS = CURRENCIES.map((value) => ({
  value,
  label: CURRENCY_LABELS[value],
}));

// Nothing chosen in advance: the currency can never be changed later.
const INITIAL_VALUES: NewAccountValues = { type: null, currency: null };

export function NewAccountForm({
  onSubmit,
  loading,
  errorMessage,
}: NewAccountFormProps) {
  const { values, errors, setField, handleSubmit } = useForm(
    INITIAL_VALUES,
    validateNewAccount,
  );

  const submit = handleSubmit(({ type, currency }) => {
    if (type && currency) onSubmit({ type, currency });
  });

  return (
    <View style={styles.form}>
      {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
      <OptionSelector
        label="Tipo de cuenta"
        options={TYPE_OPTIONS}
        selected={values.type}
        onSelect={setField('type')}
        error={errors.type}
        disabled={loading}
      />
      <OptionSelector
        label="Moneda"
        options={CURRENCY_OPTIONS}
        selected={values.currency}
        onSelect={setField('currency')}
        hint="La moneda no se puede cambiar después."
        error={errors.currency}
        disabled={loading}
      />
      <Button
        title={ACTIONS.createAccount}
        onPress={submit}
        loading={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
