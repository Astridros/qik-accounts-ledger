import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAccounts1796070147344 implements MigrationInterface {
  name = 'CreateAccounts1796070147344';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."account_type" AS ENUM('SAVINGS', 'CHECKING')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."account_currency" AS ENUM('DOP', 'USD')`,
    );
    await queryRunner.query(
      `CREATE TABLE "accounts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "account_number" character varying(10) NOT NULL, "type" "public"."account_type" NOT NULL, "currency" "public"."account_currency" NOT NULL, "balance" bigint NOT NULL DEFAULT '0', "user_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_accounts_account_number" UNIQUE ("account_number"), CONSTRAINT "CHK_accounts_account_number_format" CHECK ("account_number" ~ '^[1-9][0-9]{9}$'), CONSTRAINT "CHK_accounts_balance_non_negative" CHECK ("balance" >= 0), CONSTRAINT "PK_accounts" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_accounts_user_id_created_at" ON "accounts"  ("user_id", "created_at", "id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD CONSTRAINT "FK_accounts_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "accounts" DROP CONSTRAINT "FK_accounts_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_accounts_user_id_created_at"`,
    );
    await queryRunner.query(`DROP TABLE "accounts"`);
    await queryRunner.query(`DROP TYPE "public"."account_currency"`);
    await queryRunner.query(`DROP TYPE "public"."account_type"`);
  }
}
