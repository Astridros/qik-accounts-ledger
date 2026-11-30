import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ACCOUNT_TYPES,
  AccountType,
  CURRENCIES,
  Currency,
} from '../../domain/account';
import { CreateAccountInput } from '../../hooks/useCreateAccount';
import { spacing } from '../../theme';
import {
  ACCOUNT_TYPE_LABELS,
  ACTIONS,
  CURRENCY_LABELS,
} from '../../utils/labels';
import {
  FieldErrors,
  hasErrors,
  NewAccountValues,
  validateNewAccount,
} from '../../utils/validation';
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

export function NewAccountForm({
  onSubmit,
  loading,
  errorMessage,
}: NewAccountFormProps) {
  const [type, setType] = useState<AccountType | null>(null);
  const [currency, setCurrency] = useState<Currency | null>(null);
  const [errors, setErrors] = useState<FieldErrors<keyof NewAccountValues>>({});

  const submit = () => {
    const found = validateNewAccount({ type, currency });
    setErrors(found);
    if (!hasErrors(found) && type && currency) {
      onSubmit({ type, currency });
    }
  };

  return (
    <View style={styles.form}>
      {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
      <OptionSelector
        label="Tipo de cuenta"
        options={TYPE_OPTIONS}
        selected={type}
        onSelect={(value) => {
          setType(value);
          setErrors(({ type: _cleared, ...rest }) => rest);
        }}
        error={errors.type}
        disabled={loading}
      />
      <OptionSelector
        label="Moneda"
        options={CURRENCY_OPTIONS}
        selected={currency}
        onSelect={(value) => {
          setCurrency(value);
          setErrors(({ currency: _cleared, ...rest }) => rest);
        }}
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
