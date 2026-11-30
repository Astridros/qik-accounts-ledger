import { messageFor } from '../api/error-messages';
import { AppText } from '../components/atoms/AppText';
import { SwitchPrompt } from '../components/molecules/SwitchPrompt';
import { RegisterForm } from '../components/organisms/RegisterForm';
import { ScreenContainer } from '../components/organisms/ScreenContainer';
import { useRegister } from '../hooks/useRegister';
import { RegisterScreenProps } from '../navigation/types';
import { colors } from '../theme';
import { ACTIONS } from '../utils/labels';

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
      <SwitchPrompt
        question="¿Ya tienes usuario?"
        action={ACTIONS.signIn}
        disabled={loading}
        onPress={() => navigation.goBack()}
      />
    </ScreenContainer>
  );
}
