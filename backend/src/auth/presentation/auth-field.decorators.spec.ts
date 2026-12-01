import { ErrorDetail } from '../../common/errors/domain-error';
import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { createValidationPipe } from '../../common/validation/validation.pipe';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

const registration = {
  email: 'ana@example.com',
  password: 'Secreta123',
  fullName: 'Ana Pérez',
};

async function detailsFor(
  metatype: typeof RegisterDto | typeof LoginDto,
  value: object,
): Promise<ErrorDetail[]> {
  try {
    await createValidationPipe().transform(value, { type: 'body', metatype });
  } catch (error) {
    if (error instanceof ValidationFailedError) {
      return error.details ?? [];
    }
    throw error;
  }
  return [];
}

describe('auth field decorators', () => {
  describe('fullName', () => {
    it.each([
      ['a null character', 'Ana\u0000Pérez'],
      ['a bell', 'Ana\u0007Pérez'],
      ['an escape', 'Ana\u001bPérez'],
      ['a delete', 'Ana\u007fPérez'],
      ['a C1 control character', 'Ana\u0085Pérez'],
      ['an inner line break', 'Ana\nPérez'],
    ])('rejects %s', async (_case, fullName) => {
      expect(
        await detailsFor(RegisterDto, { ...registration, fullName }),
      ).toEqual([
        {
          field: 'fullName',
          messages: ['fullName must not contain control characters'],
        },
      ]);
    });

    it.each(['José Ñúñez', 'Zoë O’Brien', 'Ana 🌴'])(
      'accepts %p',
      async (fullName) => {
        expect(
          await detailsFor(RegisterDto, { ...registration, fullName }),
        ).toEqual([]);
      },
    );
  });

  describe('password', () => {
    const nullDetail = {
      field: 'password',
      messages: ['password must not contain null characters'],
    };

    it('rejects a null character in a new password', async () => {
      expect(
        await detailsFor(RegisterDto, {
          ...registration,
          password: 'Secreta123\u0000tail',
        }),
      ).toEqual([nullDetail]);
    });

    it('rejects a null character in a login password', async () => {
      expect(
        await detailsFor(LoginDto, {
          email: registration.email,
          password: 'Secreta123\u0000',
        }),
      ).toEqual([nullDetail]);
    });

    it('keeps accepting other characters in a login password', async () => {
      expect(
        await detailsFor(LoginDto, {
          email: registration.email,
          password: 'tab\tinside',
        }),
      ).toEqual([]);
    });
  });
});
