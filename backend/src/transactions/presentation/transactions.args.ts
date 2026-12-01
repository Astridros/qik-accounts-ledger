import { ArgsType, Field, ID, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { TransactionFilterInput } from './transaction-filter.input';

const TRANSACTIONS_PAGE_SIZE_DEFAULT = 20;
const TRANSACTIONS_PAGE_SIZE_MAX = 50;

@ArgsType()
export class TransactionsArgs {
  @Field(() => ID, { description: 'Account id (UUID)' })
  @IsUUID()
  accountId: string;

  @Field(() => TransactionFilterInput, {
    nullable: true,
    description: 'Filters by type and date range; omit to list everything',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TransactionFilterInput)
  filter?: TransactionFilterInput | null;

  @Field(() => Int, {
    defaultValue: TRANSACTIONS_PAGE_SIZE_DEFAULT,
    description: `Page size, from 1 to ${TRANSACTIONS_PAGE_SIZE_MAX}`,
  })
  @IsInt()
  @Min(1)
  @Max(TRANSACTIONS_PAGE_SIZE_MAX)
  first: number;

  @Field(() => String, {
    nullable: true,
    description: 'endCursor of the previous page; omit for the first page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  after?: string | null;
}
