import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';

// Client-supplied ids are echoed into logs and headers, so only a safe shape is accepted.
const VALID_REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

const GRAPHQL_PATH = '/graphql';
const GRAPHQL_OPERATION_NAME = /^[_A-Za-z][_0-9A-Za-z]{0,99}$/;

const logger = new Logger('HTTP');

/** Every GraphQL call shares one path, so the log names the operation instead. */
function graphqlOperation(request: Request): string | undefined {
  const body: unknown = request.body;
  if (request.path !== GRAPHQL_PATH || typeof body !== 'object' || !body) {
    return undefined;
  }
  const name = (body as { operationName?: unknown }).operationName;
  return typeof name === 'string' && GRAPHQL_OPERATION_NAME.test(name)
    ? name
    : undefined;
}

export function requestContext(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const incoming = request.header(REQUEST_ID_HEADER);
  request.requestId =
    incoming && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  response.setHeader(REQUEST_ID_HEADER, request.requestId);

  const startedAt = process.hrtime.bigint();

  response.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const statusCode = response.statusCode;
    const operation = graphqlOperation(request);
    const entry = {
      ...(operation ? { operation } : {}),
      message: 'Request completed',
      requestId: request.requestId,
      method: request.method,
      path: request.path,
      statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      result: statusCode < 400 ? 'success' : 'error',
    };

    if (statusCode >= 500) {
      logger.error(entry);
    } else if (statusCode >= 400) {
      logger.warn(entry);
    } else {
      logger.log(entry);
    }
  });

  next();
}
