import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import { InMemoryUsersRepository } from '../../../test/support/in-memory-users.repository';
import { AccessTokenPayload } from '../../common/guards/jwt-auth.guard';
import { EnvironmentVariables } from '../../config/env.validation';
import { UsersService } from '../../users/application/users.service';
import { EmailAlreadyRegisteredError } from '../../users/domain/email-already-registered.error';
import { InvalidCredentialsError } from '../domain/invalid-credentials.error';
import { PasswordHasher } from '../infrastructure/password-hasher';
import { AuthService } from './auth.service';

const SECRET = 'unit-test-secret-that-is-long-enough-1234';

const registration = {
  email: 'ana@example.com',
  password: 'Secreta123',
  fullName: 'Ana Pérez',
};

describe('AuthService', () => {
  let usersService: UsersService;
  let jwtService: JwtService;
  let service: AuthService;

  beforeAll(async () => {
    const config = new ConfigService<EnvironmentVariables, true>({
      BCRYPT_ROUNDS: 10,
      JWT_EXPIRES_IN_SECONDS: 900,
    });
    const passwordHasher = new PasswordHasher(config);
    await passwordHasher.onModuleInit();
    usersService = new UsersService(new InMemoryUsersRepository());
    jwtService = new JwtService({ secret: SECRET });
    service = new AuthService(usersService, passwordHasher, jwtService, config);
    await service.register(registration);
  });

  describe('register', () => {
    it('stores a bcrypt hash, never the plain password', async () => {
      const stored = await usersService.findByEmail(registration.email);

      expect(stored?.passwordHash).not.toBe(registration.password);
      expect(stored?.passwordHash).toMatch(/^\$2b\$10\$/);
      expect(
        await compare(registration.password, stored?.passwordHash ?? ''),
      ).toBe(true);
    });

    it('returns a signed token for the new user and its lifetime', async () => {
      const session = await service.register({
        ...registration,
        email: 'luis@example.com',
      });

      const payload = await jwtService.verifyAsync<
        AccessTokenPayload & { exp: number; iat: number }
      >(session.accessToken);
      expect(payload.sub).toBe(session.user.id);
      expect(payload.exp - payload.iat).toBe(900);
      expect(session.expiresIn).toBe(900);
      expect(session.user.email).toBe('luis@example.com');
    });

    it('rejects an email that is already registered', async () => {
      await expect(service.register(registration)).rejects.toBeInstanceOf(
        EmailAlreadyRegisteredError,
      );
    });
  });

  describe('login', () => {
    it('returns a session for valid credentials', async () => {
      const session = await service.login({
        email: registration.email,
        password: registration.password,
      });

      expect(session.user.email).toBe(registration.email);
      expect(await jwtService.verifyAsync(session.accessToken)).toMatchObject({
        sub: session.user.id,
      });
    });

    it('rejects a wrong password and an unknown email with the same error', async () => {
      const wrongPassword = await service
        .login({ email: registration.email, password: 'Otra12345' })
        .catch((e: unknown) => e);
      const unknownEmail = await service
        .login({ email: 'nobody@example.com', password: 'Secreta123' })
        .catch((e: unknown) => e);

      expect(wrongPassword).toBeInstanceOf(InvalidCredentialsError);
      expect(unknownEmail).toBeInstanceOf(InvalidCredentialsError);
      expect(wrongPassword).toEqual(unknownEmail);
      expect(wrongPassword).toMatchObject({
        code: 'UNAUTHENTICATED',
        message: 'Invalid email or password',
      });
    });
  });
});
