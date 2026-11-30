import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { ErrorResponseDto } from '../../common/swagger/error-response.dto';
import { AuthService } from '../application/auth.service';
import { AuthResponseDto } from './auth-response.dto';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

const TOO_MANY_REQUESTS_RESPONSE = {
  type: ErrorResponseDto,
  description: 'Rate limit exceeded; the Retry-After header says when to retry',
  example: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests' },
};

@ApiTags('auth')
@Public()
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Create a user and return an access token' })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Invalid fields',
    example: {
      code: 'BAD_USER_INPUT',
      message: 'Validation failed',
      details: [
        {
          field: 'password',
          messages: ['password must contain at least one digit'],
        },
      ],
    },
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'The email is already registered',
    example: { code: 'CONFLICT', message: 'Email is already registered' },
  })
  @ApiTooManyRequestsResponse(TOO_MANY_REQUESTS_RESPONSE)
  async register(@Body() body: RegisterDto): Promise<AuthResponseDto> {
    return AuthResponseDto.fromSession(await this.authService.register(body));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange email and password for an access token' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Invalid fields',
    example: {
      code: 'BAD_USER_INPUT',
      message: 'Validation failed',
      details: [{ field: 'email', messages: ['email must be an email'] }],
    },
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'Unknown email or wrong password (indistinguishable)',
    example: { code: 'UNAUTHENTICATED', message: 'Invalid email or password' },
  })
  @ApiTooManyRequestsResponse(TOO_MANY_REQUESTS_RESPONSE)
  async login(@Body() body: LoginDto): Promise<AuthResponseDto> {
    return AuthResponseDto.fromSession(await this.authService.login(body));
  }
}
