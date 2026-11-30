import { messageFor } from '../api/error-messages';
import { AppText } from '../components/atoms/AppText';
import { SwitchPrompt } from '../components/molecules/SwitchPrompt';
import { LoginForm } from '../components/organisms/LoginForm';
import { ScreenContainer } from '../components/organisms/ScreenContainer';
import { useLogin } from '../hooks/useLogin';
import { LoginScreenProps } from '../navigation/types';
import { colors } from '../theme';
import { ACTIONS } from '../utils/labels';

export function LoginScreen({ navigation }: LoginScreenProps) {
  const { submit, loading, error } = useLogin();

  return (
    <ScreenContainer>
      <AppText variant="title">Bienvenido</AppText>
      <AppText color={colors.textMuted}>
        Ingresa con tu correo y contraseña.
      </AppText>
      <LoginForm
        onSubmit={(input) => void submit(input)}
        loading={loading}
        errorMessage={error ? messageFor(error, 'login') : undefined}
      />
      <SwitchPrompt
        question="¿No tienes usuario?"
        action={ACTIONS.signUp}
        disabled={loading}
        onPress={() => navigation.navigate('Register')}
      />
    </ScreenContainer>
  );
}
