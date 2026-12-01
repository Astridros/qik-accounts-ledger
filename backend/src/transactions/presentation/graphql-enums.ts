import { registerEnumType } from '@nestjs/graphql';
import { TransactionType } from '../domain/transaction-type.enum';

registerEnumType(TransactionType, {
  name: 'TransactionType',
  description: 'CREDIT adds money to the account, DEBIT takes it out',
});
