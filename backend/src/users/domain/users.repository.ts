import { User } from './user.entity';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

export interface NewUser {
  email: string;
  passwordHash: string;
  fullName: string;
}

export interface UsersRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** Throws EmailAlreadyRegisteredError when the email is taken. */
  create(user: NewUser): Promise<User>;
}
