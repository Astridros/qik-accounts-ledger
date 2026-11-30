import { Query, Resolver } from '@nestjs/graphql';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { UnauthenticatedError } from '../../common/errors/unauthenticated.error';
import { UsersService } from '../application/users.service';
import { UserType } from './user.type';

@Resolver(() => UserType)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => UserType, { description: 'The authenticated user' })
  async me(@CurrentUser() currentUser: AuthenticatedUser): Promise<UserType> {
    const user = await this.usersService.findById(currentUser.id);
    // A valid token whose user no longer exists is treated as unauthenticated.
    if (!user) {
      throw new UnauthenticatedError();
    }
    return UserType.fromEntity(user);
  }
}
