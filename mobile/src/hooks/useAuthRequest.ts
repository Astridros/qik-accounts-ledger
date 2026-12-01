import { useCallback, useState } from 'react';
import { AuthSession } from '../api/auth-client';
import { ApiError, toApiError } from '../api/errors';
import { useSession } from './useSession';

export interface AuthRequestState<TInput> {
  submit: (input: TInput) => Promise<void>;
  loading: boolean;
  error: ApiError | null;
}

/** Sends a login or register request and, on success, starts the session. */
export function useAuthRequest<TInput>(
  request: (input: TInput) => Promise<AuthSession>,
): AuthRequestState<TInput> {
  const { signIn } = useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const submit = useCallback(
    async (input: TInput) => {
      setLoading(true);
      setError(null);
      try {
        const session = await request(input);
        await signIn(session.accessToken);
      } catch (caught) {
        setError(toApiError(caught));
      } finally {
        setLoading(false);
      }
    },
    [request, signIn],
  );

  return { submit, loading, error };
}
