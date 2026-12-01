import { InMemoryUsersRepository } from '../../../test/support/in-memory-users.repository';
import { EmailAlreadyRegisteredError } from '../domain/email-already-registered.error';
import { UsersService } from './users.service';

const newUser = {
  email: 'ana@example.com',
  passwordHash: '$2b$10$abcdefghijklmnopqrstuv',
  fullName: 'Ana Pérez',
};

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(() => {
    service = new UsersService(new InMemoryUsersRepository());
  });

  it('finds a created user by id and by email', async () => {
    const created = await service.create(newUser);

    expect(await service.findById(created.id)).toMatchObject(newUser);
    expect(await service.findByEmail('ana@example.com')).toMatchObject({
      id: created.id,
    });
  });

  it('returns null for unknown users', async () => {
    expect(
      await service.findById('3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44'),
    ).toBeNull();
    expect(await service.findByEmail('nobody@example.com')).toBeNull();
  });

  it('rejects a second user with the same email as CONFLICT', async () => {
    await service.create(newUser);

    const error = await service.create(newUser).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(EmailAlreadyRegisteredError);
    expect(error).toMatchObject({ code: 'CONFLICT' });
  });
});
