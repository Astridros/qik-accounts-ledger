import { ApiProperty } from '@nestjs/swagger';
import { IsExistingPassword, IsNormalizedEmail } from './auth-field.decorators';

export class LoginDto {
  @ApiProperty({
    example: 'ana.perez@example.com',
    description: 'Trimmed and lowercased before use',
  })
  @IsNormalizedEmail()
  email: string;

  @ApiProperty({ example: 'Secreta123' })
  @IsExistingPassword()
  password: string;
}
