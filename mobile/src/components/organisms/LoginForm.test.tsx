import { fireEvent, render, screen } from '@testing-library/react-native';
import { LoginForm } from './LoginForm';

describe('LoginForm', () => {
  const onSubmit = jest.fn();

  beforeEach(() => onSubmit.mockReset());

  async function fillAndSubmit(email: string, password: string) {
    await fireEvent.changeText(screen.getByLabelText('Correo'), email);
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), password);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Iniciar sesión' }),
    );
  }

  it('submits the trimmed email and the password', async () => {
    await render(<LoginForm onSubmit={onSubmit} loading={false} />);

    await fillAndSubmit(' ana@example.com ', 'Secreta123');

    expect(onSubmit).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: 'Secreta123',
    });
  });

  it('shows the format errors and does not submit', async () => {
    await render(<LoginForm onSubmit={onSubmit} loading={false} />);

    await fillAndSubmit('ana@', '');

    expect(screen.getByText('Ingresa un correo válido.')).toBeOnTheScreen();
    expect(screen.getByText('Ingresa tu contraseña.')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('clears a field error while the user fixes it', async () => {
    await render(<LoginForm onSubmit={onSubmit} loading={false} />);
    await fillAndSubmit('ana@', 'Secreta123');

    await fireEvent.changeText(
      screen.getByLabelText('Correo'),
      'ana@example.com',
    );

    expect(screen.queryByText('Ingresa un correo válido.')).toBeNull();
  });

  it('blocks the fields and the button while loading', async () => {
    await render(<LoginForm onSubmit={onSubmit} loading />);

    expect(screen.getByLabelText('Correo')).toBeDisabled();
    expect(screen.getByLabelText('Contraseña')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeBusy();
  });

  it('shows the message of the last failed attempt', async () => {
    await render(
      <LoginForm
        onSubmit={onSubmit}
        loading={false}
        errorMessage="Correo o contraseña incorrectos."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Correo o contraseña incorrectos.',
    );
  });
});
