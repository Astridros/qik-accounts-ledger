import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from '../../config/env.validation';
import { PasswordHasher } from './password-hasher';

describe('PasswordHasher', () => {
  let hasher: PasswordHasher;

  beforeAll(async () => {
    hasher = new PasswordHasher(
      new ConfigService<EnvironmentVariables, true>({ BCRYPT_ROUNDS: 10 }),
    );
    await hasher.onModuleInit();
  });

  it('salts every hash with the configured cost', async () => {
    const first = await hasher.hash('Secreta123');
    const second = await hasher.hash('Secreta123');

    expect(first).toMatch(/^\$2b\$10\$.{53}$/);
    expect(first).not.toBe(second);
  });

  it('verifies only the original password', async () => {
    const hash = await hasher.hash('Secreta123');

    expect(await hasher.verify('Secreta123', hash)).toBe(true);
    expect(await hasher.verify('secreta123', hash)).toBe(false);
  });

  it('never verifies when there is no stored hash', async () => {
    expect(await hasher.verify('Secreta123', null)).toBe(false);
  });
});
