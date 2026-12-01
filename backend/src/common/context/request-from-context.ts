import { ArgumentsHost } from '@nestjs/common';
import { GqlArgumentsHost, GqlContextType } from '@nestjs/graphql';
import { Request } from 'express';

export interface GraphqlContext {
  req: Request;
}

/** Returns the Express request behind an HTTP route or a GraphQL resolver. */
export function requestFromContext(host: ArgumentsHost): Request {
  if (host.getType<GqlContextType>() === 'graphql') {
    return GqlArgumentsHost.create(host).getContext<GraphqlContext>().req;
  }
  return host.switchToHttp().getRequest<Request>();
}
