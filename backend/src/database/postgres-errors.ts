import { QueryFailedError } from 'typeorm';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const LOCK_NOT_AVAILABLE = '55P03';

interface PostgresDriverError {
  code?: string;
  constraint?: string;
}

function driverErrorOf(error: unknown): PostgresDriverError | undefined {
  return error instanceof QueryFailedError
    ? (error.driverError as PostgresDriverError)
    : undefined;
}

function isConstraintViolation(
  error: unknown,
  code: string,
  constraint: string,
): boolean {
  const driverError = driverErrorOf(error);
  return driverError?.code === code && driverError.constraint === constraint;
}

export function isUniqueViolation(error: unknown, constraint: string): boolean {
  return isConstraintViolation(error, UNIQUE_VIOLATION, constraint);
}

export function isForeignKeyViolation(
  error: unknown,
  constraint: string,
): boolean {
  return isConstraintViolation(error, FOREIGN_KEY_VIOLATION, constraint);
}

/** The statement gave up waiting for a lock after lock_timeout. */
export function isLockTimeout(error: unknown): boolean {
  return driverErrorOf(error)?.code === LOCK_NOT_AVAILABLE;
}
