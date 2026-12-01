import { Matches } from 'class-validator';

// PostgreSQL rejects \u0000 in text, and no other control character belongs in free text of the API.
const WITHOUT_CONTROL_CHARACTERS = /^\P{Cc}*$/u;

/** Rejects any Unicode control character (category Cc), line breaks and tabs included. */
export function HasNoControlCharacters(): PropertyDecorator {
  return Matches(WITHOUT_CONTROL_CHARACTERS, {
    message: '$property must not contain control characters',
  });
}
