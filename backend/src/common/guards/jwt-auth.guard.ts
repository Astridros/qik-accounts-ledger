import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
import { Request } from 'express';
import { requestFromContext } from '../context/request-from-context';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { UnauthenticatedError } from '../errors/unauthenticated.error';

export interface AccessTokenPayload {
  sub: string;
}

/**
 * Global guard: every route and resolver requires a valid access token unless
 * marked with @Public(). Every failure (missing, malformed, bad signature,
 * expired) answers the same error so callers learn nothing about the token.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = requestFromContext(context);
    const token = this.extractBearerToken(request);
    request.user = { id: await this.verify(token) };
    return true;
  }

  private extractBearerToken(request: Request): string {
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      throw new UnauthenticatedError();
    }
    return token;
  }

  private async verify(token: string): Promise<string> {
    let payload: Partial<AccessTokenPayload>;
    try {
      payload = await this.jwtService.verifyAsync(token, {
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthenticatedError();
    }
    if (typeof payload.sub !== 'string' || !isUUID(payload.sub)) {
      throw new UnauthenticatedError();
    }
    return payload.sub;
  }
}
