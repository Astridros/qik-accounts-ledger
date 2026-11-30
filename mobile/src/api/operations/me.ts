import { gql, TypedDocumentNode } from '@apollo/client';
import { UserDto } from '../api-types';

export interface MeQuery {
  me: UserDto;
}

export const ME_QUERY: TypedDocumentNode<MeQuery, Record<string, never>> = gql`
  query Me {
    me {
      id
      email
      fullName
    }
  }
`;
