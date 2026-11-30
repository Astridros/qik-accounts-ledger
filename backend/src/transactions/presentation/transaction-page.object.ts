import { Field, ObjectType } from '@nestjs/graphql';
import { TransactionList } from '../application/transactions.service';
import { TransactionObject } from './transaction.object';

@ObjectType('PageInfo', {
  description: 'Where a page ends and whether more follow',
})
export class PageInfoObject {
  @Field({ description: 'True when older items remain after this page' })
  hasNextPage: boolean;

  @Field(() => String, {
    nullable: true,
    description:
      'Opaque cursor of the last item; pass it as `after` to get the next page. Null when the page is empty',
  })
  endCursor: string | null;
}

@ObjectType('TransactionPage', {
  description: 'A page of transactions, newest first',
})
export class TransactionPageObject {
  @Field(() => [TransactionObject], {
    description: 'Transactions of the page, newest first',
  })
  items: TransactionObject[];

  @Field(() => PageInfoObject)
  pageInfo: PageInfoObject;

  static fromList(list: TransactionList): TransactionPageObject {
    return {
      items: list.items.map((item) => TransactionObject.fromEntity(item)),
      pageInfo: { hasNextPage: list.hasNextPage, endCursor: list.endCursor },
    };
  }
}
