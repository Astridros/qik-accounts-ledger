import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@ArgsType()
export class AccountIdArgs {
  // Validated here so a malformed id answers BAD_USER_INPUT instead of reaching PostgreSQL.
  @Field(() => ID, { description: 'Account id (UUID)' })
  @IsUUID()
  id: string;
}
