import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ValidationFailedError } from '../errors/validation-failed.error';
import { createValidationPipe } from './validation.pipe';

class AddressInput {
  @IsString()
  @MaxLength(5)
  city: string;
}

class SampleInput {
  @IsEmail()
  email: string;

  @IsInt()
  age: number;

  @ValidateNested()
  @Type(() => AddressInput)
  address: AddressInput;
}

const metadata = { type: 'body' as const, metatype: SampleInput };

async function validationErrorFor(
  value: unknown,
): Promise<ValidationFailedError> {
  try {
    await createValidationPipe().transform(value, metadata);
  } catch (error) {
    if (error instanceof ValidationFailedError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected validation to fail');
}

describe('createValidationPipe', () => {
  it('returns a typed instance for valid input', async () => {
    const result: unknown = await createValidationPipe().transform(
      { email: 'ana@example.com', age: 30, address: { city: 'SDQ' } },
      metadata,
    );

    expect(result).toBeInstanceOf(SampleInput);
  });

  it('reports every invalid field, including nested ones, as BAD_USER_INPUT', async () => {
    const error = await validationErrorFor({
      email: 'not-an-email',
      age: 'thirty',
      address: { city: 'Santo Domingo' },
    });

    expect(error.code).toBe('BAD_USER_INPUT');
    expect(error.details?.map((detail) => detail.field)).toEqual([
      'email',
      'age',
      'address.city',
    ]);
  });

  it('rejects properties that are not part of the input', async () => {
    const error = await validationErrorFor({
      email: 'ana@example.com',
      age: 30,
      address: { city: 'SDQ' },
      isAdmin: true,
    });

    expect(error.details).toEqual([
      { field: 'isAdmin', messages: ['property isAdmin should not exist'] },
    ]);
  });
});
