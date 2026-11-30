import { messageFor } from '../api/error-messages';
import { AppText } from '../components/atoms/AppText';
import { Button } from '../components/atoms/Button';
import { RegisterForm } from '../components/organisms/RegisterForm';
import { ScreenContainer } from '../components/organisms/ScreenContainer';
import { useRegister } from '../hooks/useRegister';
import { RegisterScreenProps } from '../navigation/types';
import { colors } from '../theme';

export function RegisterScreen({ navigation }: RegisterScreenProps) {
  const { submit, loading, error } = useRegister();

  return (
    <ScreenContainer>
      <AppText color={colors.textMuted}>
        Crea tu usuario para administrar tus cuentas.
      </AppText>
      <RegisterForm
        onSubmit={(input) => void submit(input)}
        loading={loading}
        errorMessage={error ? messageFor(error, 'register') : undefined}
      />
      <Button
        title="Ya tengo usuario. Iniciar sesión"
        variant="link"
        disabled={loading}
        onPress={() => navigation.goBack()}
      />
    </ScreenContainer>
  );
}
