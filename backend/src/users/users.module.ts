import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './application/users.service';
import { User } from './domain/user.entity';
import { USERS_REPOSITORY } from './domain/users.repository';
import { TypeOrmUsersRepository } from './infrastructure/typeorm-users.repository';
import { UsersResolver } from './presentation/users.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [
    UsersService,
    UsersResolver,
    { provide: USERS_REPOSITORY, useClass: TypeOrmUsersRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
