import { Field, ID, ObjectType } from '@nestjs/graphql';
import { User } from '../domain/user.entity';

@ObjectType('User')
export class UserType {
  @Field(() => ID)
  id: string;

  @Field()
  email: string;

  @Field()
  fullName: string;

  static fromEntity(user: User): UserType {
    return { id: user.id, email: user.email, fullName: user.fullName };
  }
}
