import { fireEvent, render, screen } from '@testing-library/react-native';
import { NO_FILTERS } from '../../api/transaction-filter';
import { TransactionFilters } from './TransactionFilters';

const pickDate = async (field: 'Desde' | 'Hasta', date: Date) => {
  await fireEvent.press(
    screen.getByRole('button', { name: new RegExp(`^${field}: `) }),
  );
  await fireEvent(
    screen.getByTestId('date-picker'),
    'change',
    { type: 'set' },
    date,
  );
};

describe('TransactionFilters', () => {
  const onChange = jest.fn();

  beforeEach(() => onChange.mockReset());

  it('shows every movement by default, with any date', async () => {
    await render(<TransactionFilters value={NO_FILTERS} onChange={onChange} />);

    expect(screen.getByRole('radio', { name: 'Todos' })).toBeChecked();
    expect(
      screen.getByRole('button', { name: 'Desde: Cualquier fecha' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Hasta: Cualquier fecha' }),
    ).toBeOnTheScreen();
  });

  it('filters by type and back to every type', async () => {
    const { rerender } = await render(
      <TransactionFilters value={NO_FILTERS} onChange={onChange} />,
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Débitos' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTERS, type: 'DEBIT' });

    await rerender(
      <TransactionFilters
        value={{ ...NO_FILTERS, type: 'DEBIT' }}
        onChange={onChange}
      />,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Todos' }));
    expect(onChange).toHaveBeenLastCalledWith(NO_FILTERS);
  });

  it('applies a picked day and clears it', async () => {
    await render(<TransactionFilters value={NO_FILTERS} onChange={onChange} />);

    await pickDate('Desde', new Date(2026, 10, 1));

    expect(onChange).toHaveBeenLastCalledWith({
      ...NO_FILTERS,
      from: new Date(2026, 10, 1),
    });
    expect(
      screen.getByRole('button', { name: 'Desde: 01/11/2026' }),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Quitar' }));

    expect(onChange).toHaveBeenLastCalledWith(NO_FILTERS);
  });

  it('ignores a dismissed date dialog', async () => {
    await render(<TransactionFilters value={NO_FILTERS} onChange={onChange} />);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Desde: Cualquier fecha' }),
    );
    await fireEvent(
      screen.getByTestId('date-picker'),
      'change',
      { type: 'dismissed' },
      undefined,
    );

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('date-picker')).toBeNull();
  });

  it('refuses a from day after the to day and keeps the last valid range', async () => {
    await render(<TransactionFilters value={NO_FILTERS} onChange={onChange} />);
    await pickDate('Hasta', new Date(2026, 10, 10));
    onChange.mockReset();

    await pickDate('Desde', new Date(2026, 10, 20));

    expect(
      screen.getByText('La fecha «Desde» no puede ser posterior a «Hasta».'),
    ).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();
  });
});
