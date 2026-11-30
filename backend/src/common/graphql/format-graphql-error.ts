import { GraphQLFormattedError } from 'graphql';
import { ErrorDetail } from '../errors/domain-error';
import { ErrorCode } from '../errors/error-code';

const INTERNAL_ERROR_MESSAGE = 'Internal server error';

const PUBLIC_CODES = new Set<string>(Object.values(ErrorCode));

// Codes Apollo assigns to malformed requests (syntax, unknown fields, bad variables).
const CLIENT_REQUEST_CODES = new Set<string>([
  'GRAPHQL_PARSE_FAILED',
  'GRAPHQL_VALIDATION_FAILED',
  'BAD_REQUEST',
  'OPERATION_RESOLUTION_FAILURE',
  'PERSISTED_QUERY_NOT_FOUND',
  'PERSISTED_QUERY_NOT_SUPPORTED',
  'INTROSPECTION_DISABLED',
  'MAX_RECURSIVE_SELECTIONS_EXCEEDED',
]);

function resolveCode(code: unknown): ErrorCode {
  if (typeof code === 'string') {
    if (CLIENT_REQUEST_CODES.has(code)) {
      return ErrorCode.BAD_USER_INPUT;
    }
    if (PUBLIC_CODES.has(code)) {
      return code as ErrorCode;
    }
  }
  return ErrorCode.INTERNAL_SERVER_ERROR;
}

/**
 * Last stop before a GraphQL error leaves the server: keeps only the public
 * shape (message, locations, path, extensions.code and details) and replaces
 * anything unknown with a generic internal error.
 */
export function formatGraphqlError(
  formatted: GraphQLFormattedError,
): GraphQLFormattedError {
  const code = resolveCode(formatted.extensions?.code);
  const details = formatted.extensions?.details as ErrorDetail[] | undefined;
  const isInternal = code === ErrorCode.INTERNAL_SERVER_ERROR;

  return {
    message: isInternal ? INTERNAL_ERROR_MESSAGE : formatted.message,
    ...(formatted.locations ? { locations: formatted.locations } : {}),
    ...(formatted.path ? { path: formatted.path } : {}),
    extensions: {
      code,
      ...(details && !isInternal ? { details } : {}),
    },
  };
}
