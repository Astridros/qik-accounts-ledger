import { randomUUID } from 'node:crypto';
import { ErrorDetail } from '../../common/errors/domain-error';
import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { createValidationPipe } from '../../common/validation/validation.pipe';
import { TransactionType } from '../domain/transaction-type.enum';
import { CreateTransactionInput } from './create-transaction.input';

const input = {
  accountId: randomUUID(),
  type: TransactionType.CREDIT,
  amount: '100.00',
  idempotencyKey: randomUUID(),
};

async function validate(
  description: string,
): Promise<{ details: ErrorDetail[]; value?: CreateTransactionInput }> {
  try {
    const value = (await createValidationPipe().transform(
      { ...input, description },
      { type: 'body', metatype: CreateTransactionInput },
    )) as CreateTransactionInput;
    return { details: [], value };
  } catch (error) {
    if (error instanceof ValidationFailedError) {
      return { details: error.details ?? [] };
    }
    throw error;
  }
}

describe('CreateTransactionInput description', () => {
  it.each([
    ['a null character', '\u0000'],
    ['an inner null character', 'Pago\u0000renta'],
    ['an inner line break', 'Pago\nrenta'],
    ['an inner tab', 'Pago\trenta'],
    ['a C1 control character', 'Pago\u0085renta'],
  ])('rejects %s', async (_case, description) => {
    expect((await validate(description)).details).toEqual([
      {
        field: 'description',
        messages: ['description must not contain control characters'],
      },
    ]);
  });

  it('accepts accents and symbols', async () => {
    const { details, value } = await validate('Pago de señal: 50% ✔');

    expect(details).toEqual([]);
    expect(value?.description).toBe('Pago de señal: 50% ✔');
  });

  it('trims surrounding line breaks before checking', async () => {
    const { details, value } = await validate('\n Renta \n');

    expect(details).toEqual([]);
    expect(value?.description).toBe('Renta');
  });
});
