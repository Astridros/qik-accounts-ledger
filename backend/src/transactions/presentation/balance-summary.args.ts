import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@ArgsType()
export class BalanceSummaryArgs {
  @Field(() => ID, { description: 'Account id (UUID)' })
  @IsUUID()
  accountId: string;
}
