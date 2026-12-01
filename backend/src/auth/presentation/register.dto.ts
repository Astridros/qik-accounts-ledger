import { ApiProperty } from '@nestjs/swagger';
import {
  IsNewPassword,
  IsNormalizedEmail,
  IsTrimmedName,
} from './auth-field.decorators';

export class RegisterDto {
  @ApiProperty({
    example: 'ana.perez@example.com',
    maxLength: 254,
    description: 'Trimmed and lowercased before use',
  })
  @IsNormalizedEmail()
  email: string;

  @ApiProperty({
    example: 'Secreta123',
    minLength: 8,
    description:
      'At least 8 characters with a letter and a digit, at most 72 bytes, no null characters',
  })
  @IsNewPassword()
  password: string;

  @ApiProperty({
    example: 'Ana Pérez',
    maxLength: 100,
    description: 'Trimmed; control characters are not allowed',
  })
  @IsTrimmedName()
  fullName: string;
}
