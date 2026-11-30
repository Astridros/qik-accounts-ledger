import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTransactions1796072578865 implements MigrationInterface {
  name = 'CreateTransactions1796072578865';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."transaction_type" AS ENUM('CREDIT', 'DEBIT')`,
    );
    await queryRunner.query(
      `CREATE TABLE "transactions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "account_id" uuid NOT NULL, "type" "public"."transaction_type" NOT NULL, "amount" bigint NOT NULL, "balance_after" bigint NOT NULL, "description" character varying(140), "idempotency_key" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT clock_timestamp(), CONSTRAINT "UQ_transactions_account_id_idempotency_key" UNIQUE ("account_id", "idempotency_key"), CONSTRAINT "CHK_transactions_description_not_blank" CHECK ("description" IS NULL OR length(btrim("description")) > 0), CONSTRAINT "CHK_transactions_balance_after_non_negative" CHECK ("balance_after" >= 0), CONSTRAINT "CHK_transactions_amount_positive" CHECK ("amount" > 0), CONSTRAINT "PK_transactions" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_transactions_account_id_created_at" ON "transactions"  ("account_id", "created_at", "id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "FK_transactions_account_id" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    // Written by hand (not generated): the ledger is append-only at the database level too.
    await queryRunner.query(
      `CREATE FUNCTION "public"."transactions_reject_change"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'transactions are append-only'; END $$`,
    );
    await queryRunner.query(
      `CREATE TRIGGER "TRG_transactions_append_only" BEFORE UPDATE OR DELETE ON "transactions" FOR EACH ROW EXECUTE FUNCTION "public"."transactions_reject_change"()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER "TRG_transactions_append_only" ON "transactions"`,
    );
    await queryRunner.query(
      `DROP FUNCTION "public"."transactions_reject_change"()`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "FK_transactions_account_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_transactions_account_id_created_at"`,
    );
    await queryRunner.query(`DROP TABLE "transactions"`);
    await queryRunner.query(`DROP TYPE "public"."transaction_type"`);
  }
}
