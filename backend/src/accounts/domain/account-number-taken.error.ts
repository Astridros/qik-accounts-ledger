/**
 * The generated account number collided with an existing one. Internal on
 * purpose (not a DomainError): the service retries, and if every attempt
 * collides the client gets a generic internal error.
 */
export class AccountNumberTakenError extends Error {
  constructor() {
    super('Generated account number is already taken');
    this.name = AccountNumberTakenError.name;
  }
}
