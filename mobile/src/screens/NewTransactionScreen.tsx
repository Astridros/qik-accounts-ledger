import { messageFor, OFFLINE_WRITE_BLOCKED } from '../api/error-messages';
import { LabeledValue } from '../components/molecules/LabeledValue';
import { NewTransactionForm } from '../components/organisms/NewTransactionForm';
import { ScreenContainer } from '../components/organisms/ScreenContainer';
import { useCachedAccount } from '../hooks/useCachedAccount';
import { useConnectivity } from '../hooks/useConnectivity';
import { useCreateTransaction } from '../hooks/useCreateTransaction';
import { NewTransactionScreenProps } from '../navigation/types';
import { formatAmount } from '../utils/format-amount';

export function NewTransactionScreen({
  route,
  navigation,
}: NewTransactionScreenProps) {
  const { accountId } = route.params;
  // Only a reference for the user, read from what the detail underneath loaded.
  const account = useCachedAccount(accountId);
  const { submit, loading, error } = useCreateTransaction(accountId);
  const { online } = useConnectivity();

  return (
    <ScreenContainer>
      {account ? (
        <LabeledValue
          label="Saldo disponible"
          value={formatAmount(account.balance, account.currency)}
        />
      ) : null}
      <NewTransactionForm
        loading={loading}
        blockedReason={online ? undefined : OFFLINE_WRITE_BLOCKED}
        errorMessage={
          error ? messageFor(error, 'createTransaction') : undefined
        }
        onSubmit={(input) => {
          void submit(input).then((recorded) => {
            if (recorded) navigation.goBack();
          });
        }}
      />
    </ScreenContainer>
  );
}
