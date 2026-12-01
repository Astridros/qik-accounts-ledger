import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { requestFromContext } from '../context/request-from-context';
import { UnauthenticatedError } from '../errors/unauthenticated.error';

export interface AuthenticatedUser {
  id: string;
}

/** Injects the user resolved by the global JWT guard (HTTP and GraphQL). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const user = requestFromContext(context).user;
    if (!user) {
      throw new UnauthenticatedError();
    }
    return user;
  },
);
