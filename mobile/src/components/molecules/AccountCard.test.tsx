import { fireEvent, render, screen } from '@testing-library/react-native';
import { accountDto } from '../../../test/accounts';
import { toAccount } from '../../api/mappers';
import { AccountCard } from './AccountCard';

describe('AccountCard', () => {
  const account = toAccount(
    accountDto({ type: 'CHECKING', currency: 'USD', balance: '2500.75' }),
  );

  it('shows the type, number, currency and formatted balance', async () => {
    await render(<AccountCard account={account} onPress={jest.fn()} />);

    expect(screen.getByText('Corriente')).toBeOnTheScreen();
    expect(screen.getByText('4123456789')).toBeOnTheScreen();
    expect(screen.getByText('USD')).toBeOnTheScreen();
    expect(screen.getByText('US$2,500.75')).toBeOnTheScreen();
  });

  it('describes the whole account for screen readers and opens it', async () => {
    const onPress = jest.fn();
    await render(<AccountCard account={account} onPress={onPress} />);

    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Cuenta Corriente 4123456789, USD, saldo US$2,500.75',
      }),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
