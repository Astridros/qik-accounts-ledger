import { fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from './Button';

describe('Button', () => {
  it('runs its action when pressed', async () => {
    const onPress = jest.fn();
    await render(<Button title="Continuar" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows progress and ignores presses while loading', async () => {
    const onPress = jest.fn();
    await render(<Button title="Continuar" onPress={onPress} loading />);
    const button = screen.getByRole('button', { name: 'Continuar' });

    await fireEvent.press(button);

    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(screen.queryByText('Continuar')).toBeNull();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('ignores presses while disabled', async () => {
    const onPress = jest.fn();
    await render(<Button title="Continuar" onPress={onPress} disabled />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));

    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    expect(onPress).not.toHaveBeenCalled();
  });
});
