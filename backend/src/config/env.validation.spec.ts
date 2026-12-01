import { validateEnv } from './env.validation';

const validEnv = {
  NODE_ENV: 'development',
  PORT: '3000',
  LOG_LEVEL: 'info',
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_USERNAME: 'qik',
  DB_PASSWORD: 'secret',
  DB_NAME: 'qik_ledger',
  REDIS_HOST: 'localhost',
  REDIS_PORT: '6379',
  REDIS_DB: '0',
  JWT_SECRET: 'a-test-secret-that-is-long-enough-123',
  JWT_EXPIRES_IN_SECONDS: '3600',
  BCRYPT_ROUNDS: '10',
  AUTH_THROTTLE_LIMIT: '5',
  AUTH_THROTTLE_TTL_SECONDS: '60',
  MAX_ACCOUNTS_PER_USER: '10',
  MAX_TRANSACTION_AMOUNT: '1000000000.00',
  BALANCE_SUMMARY_CACHE_TTL_SECONDS: '300',
};

function withoutKey(key: keyof typeof validEnv): Record<string, string> {
  const copy: Record<string, string> = { ...validEnv };
  delete copy[key];
  return copy;
}

describe('validateEnv', () => {
  it('accepts a complete environment and converts numeric values', () => {
    const env = validateEnv(validEnv);

    expect(env.PORT).toBe(3000);
    expect(env.DB_PORT).toBe(5432);
    expect(env.REDIS_PORT).toBe(6379);
    expect(env.REDIS_DB).toBe(0);
    expect(env.DB_HOST).toBe('localhost');
  });

  it('names the variable that is missing', () => {
    expect(() => validateEnv(withoutKey('DB_HOST'))).toThrow(
      /DB_HOST is missing/,
    );
  });

  it('treats an empty value as missing', () => {
    expect(() => validateEnv({ ...validEnv, DB_PASSWORD: '' })).toThrow(
      /DB_PASSWORD is missing/,
    );
  });

  it('lists every missing variable at once', () => {
    const env: Record<string, string> = withoutKey('REDIS_HOST');
    delete env.DB_NAME;

    let message = '';
    try {
      validateEnv(env);
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain('DB_NAME is missing');
    expect(message).toContain('REDIS_HOST is missing');
  });

  it.each([
    ['PORT', 'not-a-number'],
    ['PORT', '70000'],
    ['DB_PORT', '0'],
    ['REDIS_DB', '16'],
    ['NODE_ENV', 'staging'],
    ['LOG_LEVEL', 'verbose'],
    ['JWT_SECRET', 'too-short-secret'],
    ['JWT_EXPIRES_IN_SECONDS', '30'],
    ['BCRYPT_ROUNDS', '4'],
    ['AUTH_THROTTLE_LIMIT', '0'],
    ['MAX_ACCOUNTS_PER_USER', '0'],
    ['MAX_ACCOUNTS_PER_USER', '101'],
    ['MAX_TRANSACTION_AMOUNT', '0'],
    ['MAX_TRANSACTION_AMOUNT', '0.50'],
    ['MAX_TRANSACTION_AMOUNT', '100.001'],
    ['MAX_TRANSACTION_AMOUNT', '1e9'],
    ['MAX_TRANSACTION_AMOUNT', '92233720368547758.08'],
    ['MAX_TRANSACTION_AMOUNT', '99999999999999999.99'],
    ['BALANCE_SUMMARY_CACHE_TTL_SECONDS', '0'],
    ['BALANCE_SUMMARY_CACHE_TTL_SECONDS', '86401'],
  ])('rejects an invalid %s (%s)', (key, value) => {
    expect(() => validateEnv({ ...validEnv, [key]: value })).toThrow(
      new RegExp(`${key} is invalid`),
    );
  });

  it('accepts a MAX_TRANSACTION_AMOUNT up to the BIGINT maximum in cents', () => {
    expect(
      validateEnv({
        ...validEnv,
        MAX_TRANSACTION_AMOUNT: '92233720368547758.07',
      }).MAX_TRANSACTION_AMOUNT,
    ).toBe('92233720368547758.07');
  });

  describe('JWT_SECRET placeholder of .env.example', () => {
    const placeholder = 'change-me-to-a-long-random-secret';

    it('is rejected in production without echoing it', () => {
      let message = '';
      try {
        validateEnv({
          ...validEnv,
          NODE_ENV: 'production',
          JWT_SECRET: placeholder,
        });
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message).toContain(
        'JWT_SECRET is the .env.example placeholder, which is not allowed in production',
      );
      expect(message).not.toContain(placeholder);
    });

    it('is listed together with the other problems', () => {
      expect(() =>
        validateEnv({
          ...withoutKey('DB_HOST'),
          NODE_ENV: 'production',
          JWT_SECRET: placeholder,
        }),
      ).toThrow(/DB_HOST is missing[\s\S]*JWT_SECRET is the \.env\.example/);
    });

    it.each(['development', 'test'])('is accepted in %s', (nodeEnv) => {
      expect(
        validateEnv({ ...validEnv, NODE_ENV: nodeEnv, JWT_SECRET: placeholder })
          .JWT_SECRET,
      ).toBe(placeholder);
    });

    it('does not affect a real secret in production', () => {
      expect(
        validateEnv({ ...validEnv, NODE_ENV: 'production' }).NODE_ENV,
      ).toBe('production');
    });
  });

  it('does not echo variable values in the error message', () => {
    let message = '';
    try {
      validateEnv({ ...validEnv, DB_PORT: 'super-secret-value' });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain('DB_PORT is invalid');
    expect(message).not.toContain('super-secret-value');
  });
});
