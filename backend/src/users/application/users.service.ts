import { Inject, Injectable } from '@nestjs/common';
import { User } from '../domain/user.entity';
import {
  NewUser,
  USERS_REPOSITORY,
  type UsersRepository,
} from '../domain/users.repository';

@Injectable()
export class UsersService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly usersRepository: UsersRepository,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findById(id);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findByEmail(email);
  }

  create(user: NewUser): Promise<User> {
    return this.usersRepository.create(user);
  }
}
