import { isUUID } from 'class-validator';
import { ValidationFailedError } from '../../common/errors/validation-failed.error';
import { TransactionPosition } from '../domain/transactions.repository';

const SEPARATOR = '|';
const CREATED_AT_PATTERN = /^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

function invalidCursor(): ValidationFailedError {
  return new ValidationFailedError([
    {
      field: 'after',
      messages: ['after must be an endCursor returned by a previous page'],
    },
  ]);
}

/** Opaque to clients: they only pass back what a page returned. */
export function encodeCursor(position: TransactionPosition): string {
  return Buffer.from(
    `${position.createdAt}${SEPARATOR}${position.id}`,
  ).toString('base64url');
}

/**
 * Rejects anything PostgreSQL could not cast (e.g. February 30), so a tampered
 * cursor answers BAD_USER_INPUT instead of reaching the database.
 */
function isRealInstant(createdAt: string): boolean {
  if (!CREATED_AT_PATTERN.test(createdAt)) {
    return false;
  }
  const milliseconds = createdAt.slice(0, 23);
  const parsed = new Date(`${milliseconds}Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 23) === milliseconds
  );
}

export function decodeCursor(cursor: string): TransactionPosition {
  const [createdAt = '', id = '', ...rest] = Buffer.from(cursor, 'base64url')
    .toString('utf8')
    .split(SEPARATOR);
  if (rest.length > 0 || !isRealInstant(createdAt) || !isUUID(id)) {
    throw invalidCursor();
  }
  return { createdAt, id };
}
