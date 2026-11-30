import { toUser } from './mappers';

describe('toUser', () => {
  it('keeps only the public fields of the user', () => {
    const dto = {
      id: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
      email: 'ana@example.com',
      fullName: 'Ana Pérez',
      __typename: 'User',
    };

    expect(toUser(dto)).toEqual({
      id: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
      email: 'ana@example.com',
      fullName: 'Ana Pérez',
    });
  });
});
