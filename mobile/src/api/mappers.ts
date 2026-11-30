import { User } from '../domain/user';
import { UserDto } from './api-types';

export function toUser(dto: UserDto): User {
  return { id: dto.id, email: dto.email, fullName: dto.fullName };
}
