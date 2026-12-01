import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

export const USER_EMAIL_UNIQUE_CONSTRAINT = 'UQ_users_email';

@Entity({ name: 'users' })
@Unique(USER_EMAIL_UNIQUE_CONSTRAINT, ['email'])
@Check('CHK_users_email_lowercase', `"email" = lower("email")`)
@Check('CHK_users_full_name_not_blank', `length(btrim("full_name")) > 0`)
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_users' })
  id: string;

  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 60 })
  passwordHash: string;

  @Column({ name: 'full_name', type: 'varchar', length: 100 })
  fullName: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
