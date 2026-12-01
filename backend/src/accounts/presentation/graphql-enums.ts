import { registerEnumType } from '@nestjs/graphql';
import { AccountType } from '../domain/account-type.enum';
import { Currency } from '../domain/currency.enum';

registerEnumType(AccountType, {
  name: 'AccountType',
  description: 'Kind of bank account',
});

registerEnumType(Currency, {
  name: 'Currency',
  description: 'Currency of an account and of all its transactions',
});
