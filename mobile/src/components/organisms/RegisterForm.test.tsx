import { fireEvent, render, screen } from '@testing-library/react-native';
import { RegisterForm } from './RegisterForm';

const VALID = {
  fullName: '  Ana Pérez ',
  email: ' ana@example.com',
  password: 'Secreta123',
  confirmPassword: 'Secreta123',
};

describe('RegisterForm', () => {
  const onSubmit = jest.fn();

  beforeEach(() => onSubmit.mockReset());

  async function fillAndSubmit(values: typeof VALID) {
    await fireEvent.changeText(
      screen.getByLabelText('Nombre completo'),
      values.fullName,
    );
    await fireEvent.changeText(screen.getByLabelText('Correo'), values.email);
    await fireEvent.changeText(
      screen.getByLabelText('Contraseña'),
      values.password,
    );
    await fireEvent.changeText(
      screen.getByLabelText('Confirmar contraseña'),
      values.confirmPassword,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Registrarme' }));
  }

  it('shows the password policy as a guide under the field', async () => {
    await render(<RegisterForm onSubmit={onSubmit} loading={false} />);

    expect(
      screen.getByText(
        'Mínimo 8 caracteres, con al menos una letra y un número.',
      ),
    ).toBeOnTheScreen();
  });

  it('submits trimmed values without the password confirmation', async () => {
    await render(<RegisterForm onSubmit={onSubmit} loading={false} />);

    await fillAndSubmit(VALID);

    expect(onSubmit).toHaveBeenCalledWith({
      fullName: 'Ana Pérez',
      email: 'ana@example.com',
      password: 'Secreta123',
    });
  });

  it('refuses passwords that do not match', async () => {
    await render(<RegisterForm onSubmit={onSubmit} loading={false} />);

    await fillAndSubmit({ ...VALID, confirmPassword: 'Secreta124' });

    expect(screen.getByText('Las contraseñas no coinciden.')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('replaces the guide with the error when the password breaks the policy', async () => {
    await render(<RegisterForm onSubmit={onSubmit} loading={false} />);

    await fillAndSubmit({
      ...VALID,
      password: 'solotexto',
      confirmPassword: 'solotexto',
    });

    expect(
      screen.getByText('La contraseña no cumple los requisitos.'),
    ).toBeOnTheScreen();
    expect(
      screen.queryByText(
        'Mínimo 8 caracteres, con al menos una letra y un número.',
      ),
    ).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('blocks every field while loading', async () => {
    await render(<RegisterForm onSubmit={onSubmit} loading />);

    for (const label of [
      'Nombre completo',
      'Correo',
      'Contraseña',
      'Confirmar contraseña',
    ]) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: 'Registrarme' })).toBeBusy();
  });
});
