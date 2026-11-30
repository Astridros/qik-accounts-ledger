import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { DomainError } from '../errors/domain-error';
import { ErrorCode } from '../errors/error-code';
import { ValidationFailedError } from '../errors/validation-failed.error';
import { AllExceptionsFilter } from './all-exceptions.filter';

class InsufficientFundsTestError extends DomainError {
  readonly code = ErrorCode.INSUFFICIENT_FUNDS;

  constructor() {
    super('Insufficient funds');
  }
}

interface CapturedResponse {
  status?: number;
  body?: unknown;
}

function runFilter(exception: unknown): CapturedResponse {
  const captured: CapturedResponse = {};
  const response = {
    status(code: number) {
      captured.status = code;
      return this;
    },
    json(body: unknown) {
      captured.body = body;
      return this;
    },
  };
  const request = { requestId: 'req-12345678', method: 'GET', path: '/x' };
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  new AllExceptionsFilter().catch(exception, host);
  return captured;
}

describe('AllExceptionsFilter', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('maps a domain error to its code and HTTP status', () => {
    expect(runFilter(new InsufficientFundsTestError())).toEqual({
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      body: { code: 'INSUFFICIENT_FUNDS', message: 'Insufficient funds' },
    });
  });

  it('includes field details for validation errors', () => {
    const details = [{ field: 'email', messages: ['email must be an email'] }];

    expect(runFilter(new ValidationFailedError(details))).toEqual({
      status: HttpStatus.BAD_REQUEST,
      body: { code: 'BAD_USER_INPUT', message: 'Validation failed', details },
    });
  });

  it.each([
    [new NotFoundException('Cannot GET /nope'), 404, 'NOT_FOUND'],
    [new UnauthorizedException(), 401, 'UNAUTHENTICATED'],
    [new BadRequestException('Bad JSON'), 400, 'BAD_USER_INPUT'],
    [new HttpException('Too many', 429), 429, 'TOO_MANY_REQUESTS'],
    [new HttpException('Payload too large', 413), 413, 'BAD_USER_INPUT'],
  ])(
    'maps framework HTTP exceptions (%s) to a stable code',
    (exception, status, code) => {
      const result = runFilter(exception);

      expect(result.status).toBe(status);
      expect(result.body).toEqual({ code, message: exception.message });
    },
  );

  it('hides the details of unexpected errors', () => {
    const error = new Error(
      'duplicate key value violates unique constraint "users_email_key"',
    );

    const result = runFilter(error);

    expect(result).toEqual({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' },
    });
    expect(JSON.stringify(result.body)).not.toMatch(/users_email_key|stack/);
  });

  it('hides the message of framework 5xx exceptions', () => {
    const result = runFilter(
      new HttpException('upstream exploded at db:5432', 502),
    );

    expect(result).toEqual({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' },
    });
  });

  it('handles thrown values that are not errors', () => {
    expect(runFilter('boom').body).toEqual({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
    });
  });
});

function runGraphqlFilter(exception: unknown): unknown {
  const request = {
    requestId: 'req-12345678',
    method: 'POST',
    path: '/graphql',
  };
  const host = {
    getType: () => 'graphql',
    getArgs: () => [{}, {}, { req: request }, {}],
  } as unknown as ArgumentsHost;

  return new AllExceptionsFilter().catch(exception, host);
}

describe('AllExceptionsFilter (GraphQL)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns a GraphQL error with the domain code in extensions', () => {
    const result = runGraphqlFilter(new InsufficientFundsTestError());

    expect(result).toBeInstanceOf(GraphQLError);
    expect(result).toMatchObject({
      message: 'Insufficient funds',
      extensions: { code: 'INSUFFICIENT_FUNDS' },
    });
  });

  it('carries validation details', () => {
    const details = [{ field: 'amount', messages: ['amount is invalid'] }];

    expect(runGraphqlFilter(new ValidationFailedError(details))).toMatchObject({
      extensions: { code: 'BAD_USER_INPUT', details },
    });
  });

  it('hides unexpected errors behind a generic internal error', () => {
    const result = runGraphqlFilter(
      new Error('insert into "users" violates check constraint'),
    );

    expect(result).toMatchObject({
      message: 'Internal server error',
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
  });
});
