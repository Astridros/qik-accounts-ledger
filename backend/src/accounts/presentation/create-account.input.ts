import { Field, InputType } from '@nestjs/graphql';
import { IsEnum } from 'class-validator';
import { AccountType } from '../domain/account-type.enum';
import { Currency } from '../domain/currency.enum';
import './graphql-enums';

@InputType({
  description: 'Data to open an account; it starts with a zero balance',
})
export class CreateAccountInput {
  @Field(() => AccountType, { description: 'Kind of account' })
  @IsEnum(AccountType)
  type: AccountType;

  @Field(() => Currency, { description: 'Cannot be changed later' })
  @IsEnum(Currency)
  currency: Currency;
}
