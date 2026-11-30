import { register, RegisterInput } from '../api/auth-client';
import { AuthRequestState, useAuthRequest } from './useAuthRequest';

export function useRegister(): AuthRequestState<RegisterInput> {
  return useAuthRequest(register);
}
