import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsByteLength,
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  NotContains,
} from 'class-validator';
import { HasNoControlCharacters } from '../../common/validation/no-control-characters.decorator';

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected instead of silently truncated.
const BCRYPT_MAX_BYTES = 72;
const PASSWORD_TOO_LONG = `password must be at most ${BCRYPT_MAX_BYTES} bytes long`;

// bcrypt also stops at the first null byte, so "abc\u0000xyz" would hash as "abc".
const NULL_CHARACTER = '\u0000';
const PASSWORD_HAS_NULL = 'password must not contain null characters';

function trim(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function trimAndLowercase(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

/** Emails are compared and stored trimmed and lowercased (the database enforces lowercase). */
export function IsNormalizedEmail(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }) => trimAndLowercase(value)),
    IsEmail(),
    MaxLength(254),
  );
}

export function IsTrimmedName(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }) => trim(value)),
    IsString(),
    IsNotEmpty(),
    MaxLength(100),
    HasNoControlCharacters(),
  );
}

/** Policy for new passwords: 8+ characters, a letter and a digit, at most 72 bytes, no null characters. */
export function IsNewPassword(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    MinLength(8),
    Matches(/\p{L}/u, { message: 'password must contain at least one letter' }),
    Matches(/\d/, { message: 'password must contain at least one digit' }),
    IsByteLength(0, BCRYPT_MAX_BYTES, { message: PASSWORD_TOO_LONG }),
    NotContains(NULL_CHARACTER, { message: PASSWORD_HAS_NULL }),
  );
}

/** Login does not re-apply the policy, so a stricter future policy never locks users out. */
export function IsExistingPassword(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    IsNotEmpty(),
    IsByteLength(0, BCRYPT_MAX_BYTES, { message: PASSWORD_TOO_LONG }),
    NotContains(NULL_CHARACTER, { message: PASSWORD_HAS_NULL }),
  );
}
