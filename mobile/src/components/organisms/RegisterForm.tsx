import { StyleSheet, View } from 'react-native';
import { RegisterInput } from '../../api/auth-client';
import { useForm } from '../../hooks/useForm';
import { spacing } from '../../theme';
import { ACTIONS } from '../../utils/labels';
import {
  PASSWORD_GUIDE,
  RegisterValues,
  validateRegister,
} from '../../utils/validation';
import { Button } from '../atoms/Button';
import { ErrorBanner } from '../molecules/ErrorBanner';
import { FormField } from '../molecules/FormField';

export interface RegisterFormProps {
  onSubmit: (input: RegisterInput) => void;
  loading: boolean;
  /** Message of the last failed attempt, already in Spanish. */
  errorMessage?: string;
}

const INITIAL_VALUES: RegisterValues = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function RegisterForm({
  onSubmit,
  loading,
  errorMessage,
}: RegisterFormProps) {
  const { values, errors, setField, handleSubmit } = useForm(
    INITIAL_VALUES,
    validateRegister,
  );

  // The confirmation only exists in the app: it is checked above and never sent.
  const submit = handleSubmit((valid) =>
    onSubmit({
      fullName: valid.fullName.trim(),
      email: valid.email.trim(),
      password: valid.password,
    }),
  );

  return (
    <View style={styles.form}>
      {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
      <FormField
        label="Nombre completo"
        value={values.fullName}
        onChangeText={setField('fullName')}
        error={errors.fullName}
        editable={!loading}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
      />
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
        hint={PASSWORD_GUIDE}
        editable={!loading}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <FormField
        label="Confirmar contraseña"
        value={values.confirmPassword}
        onChangeText={setField('confirmPassword')}
        error={errors.confirmPassword}
        editable={!loading}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
      />
      <Button title={ACTIONS.signUp} onPress={submit} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
