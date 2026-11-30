/** Shapes exactly as the backend sends them; the rest of the app uses the domain models. */

export interface UserDto {
  id: string;
  email: string;
  fullName: string;
}

export interface AuthResponseDto {
  accessToken: string;
  expiresIn: number;
  user: UserDto;
}

export interface ErrorDetailDto {
  field: string;
  messages: string[];
}

/** Body of every REST error; GraphQL errors carry the same code in extensions. */
export interface ErrorBodyDto {
  code: string;
  message: string;
  details?: ErrorDetailDto[];
}
