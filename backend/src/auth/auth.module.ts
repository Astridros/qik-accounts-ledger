import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import Redis from 'ioredis';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { EnvironmentVariables } from '../config/env.validation';
import { REDIS_CLIENT } from '../redis/redis.constants';
import { UsersModule } from '../users/users.module';
import { AuthService } from './application/auth.service';
import { PasswordHasher } from './infrastructure/password-hasher';
import { RedisThrottlerStorage } from './infrastructure/redis-throttler.storage';
import { AuthController } from './presentation/auth.controller';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService, REDIS_CLIENT],
      useFactory: (
        config: ConfigService<EnvironmentVariables, true>,
        redis: Redis,
      ) => ({
        throttlers: [
          {
            ttl:
              config.get('AUTH_THROTTLE_TTL_SECONDS', { infer: true }) * 1000,
            limit: config.get('AUTH_THROTTLE_LIMIT', { infer: true }),
          },
        ],
        errorMessage: 'Too many requests',
        storage: new RedisThrottlerStorage(redis),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordHasher,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
