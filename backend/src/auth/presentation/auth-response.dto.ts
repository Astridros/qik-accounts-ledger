import { ApiProperty } from '@nestjs/swagger';
import { AuthSession } from '../application/auth.service';

class AuthUserDto {
  @ApiProperty({
    format: 'uuid',
    example: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
  })
  id: string;

  @ApiProperty({ example: 'ana.perez@example.com' })
  email: string;

  @ApiProperty({ example: 'Ana Pérez' })
  fullName: string;
}

export class AuthResponseDto {
  @ApiProperty({
    description: 'JWT to send as `Authorization: Bearer <token>`',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;

  @ApiProperty({ description: 'Token lifetime in seconds', example: 3600 })
  expiresIn: number;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;

  static fromSession(session: AuthSession): AuthResponseDto {
    const { id, email, fullName } = session.user;
    return {
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
      user: { id, email, fullName },
    };
  }
}
