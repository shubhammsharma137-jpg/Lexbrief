import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "judgments" ADD COLUMN "presiding_id" integer;
  ALTER TABLE "judgments" ADD CONSTRAINT "judgments_presiding_id_judges_id_fk" FOREIGN KEY ("presiding_id") REFERENCES "public"."judges"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "judgments_presiding_idx" ON "judgments" USING btree ("presiding_id");
  ALTER TABLE "judges" DROP COLUMN "honorific";
  DROP TYPE "public"."enum_judges_honorific";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_judges_honorific" AS ENUM('CJI', 'J');
  ALTER TABLE "judgments" DROP CONSTRAINT "judgments_presiding_id_judges_id_fk";
  
  DROP INDEX "judgments_presiding_idx";
  ALTER TABLE "judges" ADD COLUMN "honorific" "enum_judges_honorific" DEFAULT 'J';
  ALTER TABLE "judgments" DROP COLUMN "presiding_id";`)
}
