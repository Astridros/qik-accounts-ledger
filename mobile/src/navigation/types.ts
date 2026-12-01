import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Account } from '../domain/account';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainStackParamList = {
  Accounts: undefined;
  NewAccount: undefined;
  AccountDetail: { accountId: Account['id'] };
  NewTransaction: { accountId: Account['id'] };
};

export type LoginScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'Login'
>;
export type RegisterScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'Register'
>;
export type AccountsScreenProps = NativeStackScreenProps<
  MainStackParamList,
  'Accounts'
>;
export type NewAccountScreenProps = NativeStackScreenProps<
  MainStackParamList,
  'NewAccount'
>;
export type AccountDetailScreenProps = NativeStackScreenProps<
  MainStackParamList,
  'AccountDetail'
>;
export type NewTransactionScreenProps = NativeStackScreenProps<
  MainStackParamList,
  'NewTransaction'
>;
