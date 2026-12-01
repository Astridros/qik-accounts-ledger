import { randomUUID } from 'node:crypto';
import { EmailAlreadyRegisteredError } from '../../src/users/domain/email-already-registered.error';
import { User } from '../../src/users/domain/user.entity';
import {
  NewUser,
  UsersRepository,
} from '../../src/users/domain/users.repository';

/** Mirrors the UNIQUE constraint on email so services can be tested without PostgreSQL. */
export class InMemoryUsersRepository implements UsersRepository {
  private readonly users = new Map<string, User>();

  findById(id: string): Promise<User | null> {
    return Promise.resolve(this.users.get(id) ?? null);
  }

  findByEmail(email: string): Promise<User | null> {
    const user = [...this.users.values()].find((u) => u.email === email);
    return Promise.resolve(user ?? null);
  }

  async create(newUser: NewUser): Promise<User> {
    if (await this.findByEmail(newUser.email)) {
      throw new EmailAlreadyRegisteredError();
    }
    const now = new Date();
    const user = Object.assign(new User(), {
      ...newUser,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    });
    this.users.set(user.id, user);
    return user;
  }
}
