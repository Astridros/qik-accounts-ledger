import { messageFor } from '../api/error-messages';
import { AppText } from '../components/atoms/AppText';
import { NewAccountForm } from '../components/organisms/NewAccountForm';
import { ScreenContainer } from '../components/organisms/ScreenContainer';
import { useCreateAccount } from '../hooks/useCreateAccount';
import { NewAccountScreenProps } from '../navigation/types';
import { colors } from '../theme';

export function NewAccountScreen({ navigation }: NewAccountScreenProps) {
  const { create, loading, error } = useCreateAccount();

  return (
    <ScreenContainer>
      <AppText color={colors.textMuted}>
        La cuenta se abre con saldo cero.
      </AppText>
      <NewAccountForm
        loading={loading}
        errorMessage={error ? messageFor(error, 'createAccount') : undefined}
        onSubmit={(input) => {
          void create(input).then((created) => {
            if (created) navigation.goBack();
          });
        }}
      />
    </ScreenContainer>
  );
}
