import {
  CombinedGraphQLErrors,
  ServerError,
  ServerParseError,
} from '@apollo/client/errors';
import { ErrorBodyDto, ErrorDetailDto } from './api-types';

/** Stable codes of the backend plus the failures that never reach it. */
export const ERROR_CODES = [
  'UNAUTHENTICATED',
  'NOT_FOUND',
  'BAD_USER_INPUT',
  'INSUFFICIENT_FUNDS',
  'CONFLICT',
  'TOO_MANY_REQUESTS',
  'INTERNAL_SERVER_ERROR',
  'NETWORK_ERROR',
  'TIMEOUT',
  'UNKNOWN',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly details: ErrorDetailDto[] = [],
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

function isErrorCode(value: unknown): value is ErrorCode {
  return (
    typeof value === 'string' &&
    (ERROR_CODES as readonly string[]).includes(value)
  );
}

function codeForStatus(status: number): ErrorCode {
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 429) return 'TOO_MANY_REQUESTS';
  if (status >= 500) return 'INTERNAL_SERVER_ERROR';
  if (status >= 400) return 'BAD_USER_INPUT';
  return 'UNKNOWN';
}

/** Error of a REST response: the backend code when the body has one, otherwise the status. */
export function fromErrorResponse(status: number, body: unknown): ApiError {
  const errorBody = body as Partial<ErrorBodyDto> | null;
  if (errorBody && isErrorCode(errorBody.code)) {
    return new ApiError(errorBody.code, errorBody.details ?? []);
  }
  return new ApiError(codeForStatus(status));
}

function fromGraphqlErrors(error: CombinedGraphQLErrors): ApiError {
  const extensions = error.errors[0]?.extensions;
  const code = extensions?.code;
  if (!isErrorCode(code)) {
    return new ApiError('UNKNOWN');
  }
  return new ApiError(
    code,
    (extensions?.details as ErrorDetailDto[] | undefined) ?? [],
  );
}

/** Normalizes anything thrown by fetch, the REST client or Apollo into an ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (CombinedGraphQLErrors.is(error)) {
    return fromGraphqlErrors(error);
  }
  if (ServerError.is(error) || ServerParseError.is(error)) {
    return new ApiError(codeForStatus(error.statusCode));
  }
  if (error instanceof Error && error.name === 'AbortError') {
    return new ApiError('TIMEOUT');
  }
  // fetch rejects with a TypeError when the server cannot be reached.
  if (error instanceof TypeError) {
    return new ApiError('NETWORK_ERROR');
  }
  return new ApiError('UNKNOWN');
}
