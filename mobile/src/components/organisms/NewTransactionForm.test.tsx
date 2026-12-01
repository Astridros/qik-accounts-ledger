import { fireEvent, render, screen } from '@testing-library/react-native';
import { NewTransactionForm } from './NewTransactionForm';

describe('NewTransactionForm', () => {
  const onSubmit = jest.fn();

  beforeEach(() => onSubmit.mockReset());

  async function fill(type: string | null, amount: string, description = '') {
    if (type) {
      await fireEvent.press(screen.getByRole('radio', { name: type }));
    }
    await fireEvent.changeText(screen.getByLabelText('Monto'), amount);
    await fireEvent.changeText(
      screen.getByLabelText('Descripción (opcional)'),
      description,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));
  }

  it('submits the amount normalized to two decimals and the trimmed description', async () => {
    await render(<NewTransactionForm onSubmit={onSubmit} loading={false} />);

    await fill('Crédito', '1500.5', '  Nómina  ');

    expect(onSubmit).toHaveBeenCalledWith({
      type: 'CREDIT',
      amount: '1500.50',
      description: 'Nómina',
    });
  });

  it('sends no description when it is left blank', async () => {
    await render(<NewTransactionForm onSubmit={onSubmit} loading={false} />);

    await fill('Débito', '300', '   ');

    expect(onSubmit).toHaveBeenCalledWith({
      type: 'DEBIT',
      amount: '300.00',
      description: null,
    });
  });

  it('asks for the type and the amount before submitting', async () => {
    await render(<NewTransactionForm onSubmit={onSubmit} loading={false} />);

    await fill(null, '');

    expect(screen.getByText('Elige el tipo de transacción.')).toBeOnTheScreen();
    expect(screen.getByText('Ingresa el monto.')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('explains how to write an amount typed with a comma', async () => {
    await render(<NewTransactionForm onSubmit={onSubmit} loading={false} />);

    await fill('Crédito', '1500,50');

    expect(
      screen.getByText(
        'Usa punto para los decimales, sin separador de miles (ejemplo: 1500.00).',
      ),
    ).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows the amount guide until there is an error', async () => {
    await render(<NewTransactionForm onSubmit={onSubmit} loading={false} />);

    expect(screen.getByText('Ejemplo: 1500.00')).toBeOnTheScreen();

    await fill('Crédito', '0');

    expect(
      screen.getByText('El monto debe ser mayor que cero.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Ejemplo: 1500.00')).toBeNull();
  });

  it('blocks every field and the button while sending', async () => {
    await render(<NewTransactionForm onSubmit={onSubmit} loading />);

    expect(screen.getByRole('radio', { name: 'Crédito' })).toBeDisabled();
    expect(screen.getByLabelText('Monto')).toBeDisabled();
    expect(screen.getByLabelText('Descripción (opcional)')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeBusy();
  });

  it('blocks sending and explains why while offline', async () => {
    await render(
      <NewTransactionForm
        onSubmit={onSubmit}
        loading={false}
        blockedReason="Necesitas conexión para enviar esta operación."
        errorMessage="Saldo insuficiente para este débito."
      />,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Crédito' }));
    await fireEvent.changeText(screen.getByLabelText('Monto'), '100');
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));

    expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Necesitas conexión para enviar esta operación.',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows the message of the last failed attempt', async () => {
    await render(
      <NewTransactionForm
        onSubmit={onSubmit}
        loading={false}
        errorMessage="Saldo insuficiente para este débito."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Saldo insuficiente para este débito.',
    );
  });
});
