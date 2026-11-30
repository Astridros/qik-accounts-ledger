import { QueryFailedError } from 'typeorm';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

interface PostgresDriverError {
  code?: string;
  constraint?: string;
}

function isConstraintViolation(
  error: unknown,
  code: string,
  constraint: string,
): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as PostgresDriverError;
  return driverError.code === code && driverError.constraint === constraint;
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
