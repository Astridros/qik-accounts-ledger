import { render, screen } from '@testing-library/react-native';
import { transactionDto } from '../../../test/accounts';
import { toTransaction } from '../../api/mappers';
import { formatDateTime } from '../../utils/format-date';
import { TransactionRow } from './TransactionRow';

describe('TransactionRow', () => {
  it('reads a credit as one sentence with its balance afterwards', async () => {
    const credit = toTransaction(
      transactionDto({ amount: '1000.00', balanceAfter: '1000.00' }),
    );

    await render(<TransactionRow transaction={credit} currency="DOP" />);

    expect(
      screen.getByLabelText(
        `Crédito de RD$1,000.00, Depósito, ${formatDateTime(credit.createdAt)}, saldo RD$1,000.00`,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('+RD$1,000.00')).toBeOnTheScreen();
  });

  it('names the type in words, not only by color, and marks a missing description', async () => {
    const debit = toTransaction(
      transactionDto({
        type: 'DEBIT',
        amount: '300.00',
        balanceAfter: '700.00',
        description: null,
      }),
    );

    await render(<TransactionRow transaction={debit} currency="USD" />);

    expect(screen.getByText('Débito')).toBeOnTheScreen();
    expect(screen.getByText('−US$300.00')).toBeOnTheScreen();
    expect(screen.getByText('Sin descripción')).toBeOnTheScreen();
    expect(screen.getByText('Saldo: US$700.00')).toBeOnTheScreen();
  });
});
