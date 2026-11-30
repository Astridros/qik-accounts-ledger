import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { EnvironmentVariables } from '../../config/env.validation';

@Injectable()
export class PasswordHasher implements OnModuleInit {
  private readonly rounds: number;
  private dummyHash: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.rounds = config.get('BCRYPT_ROUNDS', { infer: true });
  }

  /**
   * Hash of a random secret with the same cost as real hashes. Verifying against
   * it when the user does not exist makes both login failures take the same time.
   */
  async onModuleInit(): Promise<void> {
    this.dummyHash = await hash(randomBytes(32).toString('hex'), this.rounds);
  }

  hash(password: string): Promise<string> {
    return hash(password, this.rounds);
  }

  async verify(
    password: string,
    passwordHash: string | null,
  ): Promise<boolean> {
    const matches = await compare(password, passwordHash ?? this.dummyHash);
    return passwordHash !== null && matches;
  }
}
