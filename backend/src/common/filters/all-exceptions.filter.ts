import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { GqlContextType } from '@nestjs/graphql';
import { Response } from 'express';
import { GraphQLError } from 'graphql';
import { requestFromContext } from '../context/request-from-context';
import { DomainError, ErrorDetail } from '../errors/domain-error';
import { ERROR_CODE_HTTP_STATUS, ErrorCode } from '../errors/error-code';

export interface ErrorResponseBody {
  code: ErrorCode;
  message: string;
  details?: ErrorDetail[];
}

interface ResolvedError {
  status: number;
  body: ErrorResponseBody;
}

const INTERNAL_ERROR_MESSAGE = 'Internal server error';

const HTTP_STATUS_ERROR_CODE: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHENTICATED,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.TOO_MANY_REQUESTS,
};

/**
 * Single translation point for REST and GraphQL: both get the same code and
 * message, REST as the response body and GraphQL as extensions.code.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): GraphQLError | void {
    const { status, body } = this.resolve(exception);

    if (status >= 500) {
      this.logUnexpected(exception, host);
    }

    if (host.getType<GqlContextType>() === 'graphql') {
      return new GraphQLError(body.message, {
        extensions: {
          code: body.code,
          ...(body.details ? { details: body.details } : {}),
        },
      });
    }

    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }

  private logUnexpected(exception: unknown, host: ArgumentsHost): void {
    const request = requestFromContext(host);
    this.logger.error({
      message: 'Unhandled exception',
      requestId: request.requestId,
      method: request.method,
      path: request.path,
      error:
        exception instanceof Error
          ? { name: exception.name, message: exception.message }
          : String(exception),
      stack: exception instanceof Error ? exception.stack : undefined,
    });
  }

  private resolve(exception: unknown): ResolvedError {
    if (exception instanceof DomainError) {
      return {
        status: ERROR_CODE_HTTP_STATUS[exception.code],
        body: {
          code: exception.code,
          message: exception.message,
          ...(exception.details ? { details: exception.details } : {}),
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status < 500) {
        return {
          status,
          body: {
            code: HTTP_STATUS_ERROR_CODE[status] ?? ErrorCode.BAD_USER_INPUT,
            message: exception.message,
          },
        };
      }
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        code: ErrorCode.INTERNAL_SERVER_ERROR,
        message: INTERNAL_ERROR_MESSAGE,
      },
    };
  }
}
