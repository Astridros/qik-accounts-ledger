import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ErrorDetail } from '../errors/domain-error';
import { ErrorCode } from '../errors/error-code';
import { ErrorResponseBody } from '../filters/all-exceptions.filter';

class ErrorDetailDto implements ErrorDetail {
  @ApiProperty({ example: 'email' })
  field: string;

  @ApiProperty({ type: [String], example: ['email must be an email'] })
  messages: string[];
}

export class ErrorResponseDto implements ErrorResponseBody {
  @ApiProperty({ enum: Object.values(ErrorCode), example: 'BAD_USER_INPUT' })
  code: ErrorCode;

  @ApiProperty({ example: 'Validation failed' })
  message: string;

  @ApiPropertyOptional({
    type: [ErrorDetailDto],
    description: 'Present only for BAD_USER_INPUT caused by invalid fields',
  })
  details?: ErrorDetailDto[];
}
