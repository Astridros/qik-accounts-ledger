import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../database/postgres-errors';
import { EmailAlreadyRegisteredError } from '../domain/email-already-registered.error';
import { USER_EMAIL_UNIQUE_CONSTRAINT, User } from '../domain/user.entity';
import { NewUser, UsersRepository } from '../domain/users.repository';

@Injectable()
export class TypeOrmUsersRepository implements UsersRepository {
  constructor(
    @InjectRepository(User) private readonly repository: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.repository.findOneBy({ id });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repository.findOneBy({ email });
  }

  async create(user: NewUser): Promise<User> {
    try {
      return await this.repository.save(this.repository.create(user));
    } catch (error) {
      if (isUniqueViolation(error, USER_EMAIL_UNIQUE_CONSTRAINT)) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }
}
