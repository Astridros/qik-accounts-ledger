import { applyDecorators } from '@nestjs/common';
import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsISO8601, IsOptional, Matches } from 'class-validator';
import { TransactionType } from '../domain/transaction-type.enum';
import './graphql-enums';

// Without an explicit offset a date-time would be read in the server's zone.
const ENDS_WITH_OFFSET = /(?:Z|[+-]\d{2}:\d{2})$/;

function IsDateTimeWithOffset(): PropertyDecorator {
  return applyDecorators(
    IsOptional(),
    IsISO8601({ strict: true, strictSeparator: true }),
    Matches(ENDS_WITH_OFFSET, {
      message: '$property must include a time zone offset (Z or ±hh:mm)',
    }),
  );
}

@InputType({
  description: 'Filters of the transaction list; omitted fields do not filter',
})
export class TransactionFilterInput {
  @Field(() => TransactionType, {
    nullable: true,
    description: 'Only credits or only debits',
  })
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Inclusive lower bound, ISO 8601 date-time with offset, e.g. "2026-11-30T00:00:00.000-04:00"',
  })
  @IsDateTimeWithOffset()
  from?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Inclusive upper bound, ISO 8601 date-time with offset, e.g. "2026-11-30T23:59:59.999-04:00"',
  })
  @IsDateTimeWithOffset()
  to?: string | null;
}
