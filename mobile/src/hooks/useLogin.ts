import { login, LoginInput } from '../api/auth-client';
import { AuthRequestState, useAuthRequest } from './useAuthRequest';

export function useLogin(): AuthRequestState<LoginInput> {
  return useAuthRequest(login);
}
