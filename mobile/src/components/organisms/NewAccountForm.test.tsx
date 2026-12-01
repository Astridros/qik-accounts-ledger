import { fireEvent, render, screen } from '@testing-library/react-native';
import { NewAccountForm } from './NewAccountForm';

describe('NewAccountForm', () => {
  const onSubmit = jest.fn();

  beforeEach(() => onSubmit.mockReset());

  const submit = () =>
    fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

  it('offers every account type and currency, none chosen in advance', async () => {
    await render(<NewAccountForm onSubmit={onSubmit} loading={false} />);

    for (const option of [
      'Ahorros',
      'Corriente',
      'Pesos dominicanos (DOP)',
      'Dólares estadounidenses (USD)',
    ]) {
      expect(screen.getByRole('radio', { name: option })).not.toBeChecked();
    }
    expect(
      screen.getByText('La moneda no se puede cambiar después.'),
    ).toBeOnTheScreen();
  });

  it('submits the chosen type and currency', async () => {
    await render(<NewAccountForm onSubmit={onSubmit} loading={false} />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Corriente' }));
    await fireEvent.press(
      screen.getByRole('radio', { name: 'Dólares estadounidenses (USD)' }),
    );
    await submit();

    expect(screen.getByRole('radio', { name: 'Corriente' })).toBeChecked();
    expect(onSubmit).toHaveBeenCalledWith({
      type: 'CHECKING',
      currency: 'USD',
    });
  });

  it('asks for both choices before submitting', async () => {
    await render(<NewAccountForm onSubmit={onSubmit} loading={false} />);

    await submit();

    expect(screen.getByText('Elige el tipo de cuenta.')).toBeOnTheScreen();
    expect(screen.getByText('Elige la moneda.')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('clears the error of a choice once it is made', async () => {
    await render(<NewAccountForm onSubmit={onSubmit} loading={false} />);
    await submit();

    await fireEvent.press(screen.getByRole('radio', { name: 'Ahorros' }));

    expect(screen.queryByText('Elige el tipo de cuenta.')).toBeNull();
    expect(screen.getByText('Elige la moneda.')).toBeOnTheScreen();
  });

  it('blocks the choices and the button while creating', async () => {
    await render(<NewAccountForm onSubmit={onSubmit} loading />);

    expect(screen.getByRole('radio', { name: 'Ahorros' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeBusy();
  });

  it('blocks sending and explains why while offline', async () => {
    await render(
      <NewAccountForm
        onSubmit={onSubmit}
        loading={false}
        blockedReason="Necesitas conexión para enviar esta operación."
      />,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Ahorros' }));
    await fireEvent.press(
      screen.getByRole('radio', { name: 'Pesos dominicanos (DOP)' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Necesitas conexión para enviar esta operación.',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows the message of the last failed attempt', async () => {
    await render(
      <NewAccountForm
        onSubmit={onSubmit}
        loading={false}
        errorMessage="Alcanzaste el máximo de cuentas permitidas."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Alcanzaste el máximo de cuentas permitidas.',
    );
  });
});
