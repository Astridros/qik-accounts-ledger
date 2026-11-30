import { Field, ID, ObjectType } from '@nestjs/graphql';
import { User } from '../domain/user.entity';

@ObjectType('User', { description: 'Public profile of a user' })
export class UserObject {
  @Field(() => ID, { description: 'User id (UUID)' })
  id: string;

  @Field({ description: 'Login email, stored trimmed and lowercased' })
  email: string;

  @Field({ description: 'Full name as provided at registration' })
  fullName: string;

  static fromEntity(user: User): UserObject {
    return { id: user.id, email: user.email, fullName: user.fullName };
  }
}
