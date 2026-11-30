import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AccessTokenPayload } from '../../common/guards/jwt-auth.guard';
import { EnvironmentVariables } from '../../config/env.validation';
import { UsersService } from '../../users/application/users.service';
import { User } from '../../users/domain/user.entity';
import { InvalidCredentialsError } from '../domain/invalid-credentials.error';
import { PasswordHasher } from '../infrastructure/password-hasher';

export interface RegisterCommand {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginCommand {
  email: string;
  password: string;
}

export interface AuthSession {
  accessToken: string;
  expiresIn: number;
  user: User;
}

@Injectable()
export class AuthService {
  private readonly expiresIn: number;

  constructor(
    private readonly usersService: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly jwtService: JwtService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.expiresIn = config.get('JWT_EXPIRES_IN_SECONDS', { infer: true });
  }

  async register(command: RegisterCommand): Promise<AuthSession> {
    const user = await this.usersService.create({
      email: command.email,
      fullName: command.fullName,
      passwordHash: await this.passwordHasher.hash(command.password),
    });
    return this.startSession(user);
  }

  async login(command: LoginCommand): Promise<AuthSession> {
    const user = await this.usersService.findByEmail(command.email);
    const valid = await this.passwordHasher.verify(
      command.password,
      user?.passwordHash ?? null,
    );
    if (!user || !valid) {
      throw new InvalidCredentialsError();
    }
    return this.startSession(user);
  }

  private async startSession(user: User): Promise<AuthSession> {
    const payload: AccessTokenPayload = { sub: user.id };
    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: this.expiresIn,
    });
    return { accessToken, expiresIn: this.expiresIn, user };
  }
}
