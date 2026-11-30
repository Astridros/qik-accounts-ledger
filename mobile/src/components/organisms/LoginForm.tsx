import { StyleSheet, View } from 'react-native';
import { LoginInput } from '../../api/auth-client';
import { useForm } from '../../hooks/useForm';
import { spacing } from '../../theme';
import { ACTIONS } from '../../utils/labels';
import { LoginValues, validateLogin } from '../../utils/validation';
import { Button } from '../atoms/Button';
import { ErrorBanner } from '../molecules/ErrorBanner';
import { FormField } from '../molecules/FormField';

export interface LoginFormProps {
  onSubmit: (input: LoginInput) => void;
  loading: boolean;
  /** Message of the last failed attempt, already in Spanish. */
  errorMessage?: string;
}

const INITIAL_VALUES: LoginValues = { email: '', password: '' };

export function LoginForm({ onSubmit, loading, errorMessage }: LoginFormProps) {
  const { values, errors, setField, handleSubmit } = useForm(
    INITIAL_VALUES,
    validateLogin,
  );

  const submit = handleSubmit((valid) =>
    onSubmit({ email: valid.email.trim(), password: valid.password }),
  );

  return (
    <View style={styles.form}>
      {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
      <FormField
        label="Correo"
        value={values.email}
        onChangeText={setField('email')}
        error={errors.email}
        editable={!loading}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <FormField
        label="Contraseña"
        value={values.password}
        onChangeText={setField('password')}
        error={errors.password}
        editable={!loading}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={submit}
      />
      <Button title={ACTIONS.signIn} onPress={submit} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
