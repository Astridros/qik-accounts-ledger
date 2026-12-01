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
} from 'class-validator';

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected instead of silently truncated.
const BCRYPT_MAX_BYTES = 72;
const PASSWORD_TOO_LONG = `password must be at most ${BCRYPT_MAX_BYTES} bytes long`;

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
  );
}

/** Policy for new passwords: 8+ characters, a letter and a digit, at most 72 bytes. */
export function IsNewPassword(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    MinLength(8),
    Matches(/\p{L}/u, { message: 'password must contain at least one letter' }),
    Matches(/\d/, { message: 'password must contain at least one digit' }),
    IsByteLength(0, BCRYPT_MAX_BYTES, { message: PASSWORD_TOO_LONG }),
  );
}

/** Login does not re-apply the policy, so a stricter future policy never locks users out. */
export function IsExistingPassword(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    IsNotEmpty(),
    IsByteLength(0, BCRYPT_MAX_BYTES, { message: PASSWORD_TOO_LONG }),
  );
}
