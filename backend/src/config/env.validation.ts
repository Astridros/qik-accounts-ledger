import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export const NODE_ENVIRONMENTS = ['development', 'test', 'production'] as const;
export type NodeEnvironment = (typeof NODE_ENVIRONMENTS)[number];

export const LOG_LEVELS = ['error', 'warn', 'info', 'debug'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export class EnvironmentVariables {
  @IsIn(NODE_ENVIRONMENTS)
  NODE_ENV: NodeEnvironment;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number;

  @IsString()
  @IsNotEmpty()
  DB_HOST: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT: number;

  @IsString()
  @IsNotEmpty()
  DB_USERNAME: string;

  @IsString()
  @IsNotEmpty()
  DB_PASSWORD: string;

  @IsString()
  @IsNotEmpty()
  DB_NAME: string;

  @IsString()
  @IsNotEmpty()
  REDIS_HOST: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  REDIS_PORT: number;

  @IsInt()
  @Min(0)
  @Max(15)
  REDIS_DB: number;

  @IsIn(LOG_LEVELS)
  LOG_LEVEL: LogLevel;

  @IsString()
  @MinLength(32)
  JWT_SECRET: string;

  @IsInt()
  @Min(60)
  @Max(86400)
  JWT_EXPIRES_IN_SECONDS: number;

  @IsInt()
  @Min(10)
  @Max(14)
  BCRYPT_ROUNDS: number;

  @IsInt()
  @Min(1)
  @Max(1000)
  AUTH_THROTTLE_LIMIT: number;

  @IsInt()
  @Min(1)
  @Max(3600)
  AUTH_THROTTLE_TTL_SECONDS: number;

  @IsInt()
  @Min(1)
  @Max(100)
  MAX_ACCOUNTS_PER_USER: number;

  // Decimal string like the API amounts: at least 1.00, up to 2 decimals, within BIGINT cents.
  @Matches(/^[1-9]\d{0,16}(?:\.\d{1,2})?$/, {
    message:
      'MAX_TRANSACTION_AMOUNT must be a decimal of at least 1 with up to 2 decimals',
  })
  MAX_TRANSACTION_AMOUNT: string;

  @IsInt()
  @Min(1)
  @Max(86400)
  BALANCE_SUMMARY_CACHE_TTL_SECONDS: number;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    const problems = errors.map((error) => {
      const value = config[error.property];
      const reason =
        value === undefined || value === '' ? 'is missing' : 'is invalid';
      return `  - ${error.property} ${reason}`;
    });
    throw new Error(
      `Invalid environment configuration:\n${problems.join('\n')}`,
    );
  }

  return env;
}
