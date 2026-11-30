import { render, screen } from '@testing-library/react-native';
import { summaryDto } from '../../../test/accounts';
import { toBalanceSummary } from '../../api/mappers';
import { BalanceSummaryCard } from './BalanceSummaryCard';

describe('BalanceSummaryCard', () => {
  it('shows every total in the currency of the account', async () => {
    const summary = toBalanceSummary(
      summaryDto({
        currency: 'USD',
        currentBalance: '1050.25',
        totalCredits: '2000.00',
        totalDebits: '949.75',
        transactionCount: 7,
      }),
    );

    await render(<BalanceSummaryCard summary={summary} loading={false} />);

    expect(
      screen.getByLabelText('Saldo actual: US$1,050.25'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Total de créditos: US$2,000.00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Total de débitos: US$949.75'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Movimientos: 7')).toBeOnTheScreen();
  });

  it('shows progress while the summary loads', async () => {
    await render(<BalanceSummaryCard summary={null} loading />);

    expect(screen.getByLabelText('Cargando resumen')).toBeOnTheScreen();
  });

  it('says the summary is unavailable when it could not be loaded', async () => {
    await render(<BalanceSummaryCard summary={null} loading={false} />);

    expect(screen.getByText('Resumen no disponible.')).toBeOnTheScreen();
  });
});
