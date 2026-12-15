import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_judges_portrait_licence" AS ENUM('public-domain', 'cc0', 'cc-by-4.0', 'cc-by-sa-4.0', 'cc-by-3.0', 'cc-by-sa-3.0', 'permission');
  ALTER TABLE "judges" ADD COLUMN "portrait_id" integer;
  ALTER TABLE "judges" ADD COLUMN "portrait_credit" varchar;
  ALTER TABLE "judges" ADD COLUMN "portrait_licence" "enum_judges_portrait_licence";
  ALTER TABLE "judges" ADD COLUMN "portrait_source" varchar;
  ALTER TABLE "judges" ADD CONSTRAINT "judges_portrait_id_media_id_fk" FOREIGN KEY ("portrait_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "judges_portrait_idx" ON "judges" USING btree ("portrait_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "judges" DROP CONSTRAINT "judges_portrait_id_media_id_fk";
  
  DROP INDEX "judges_portrait_idx";
  ALTER TABLE "judges" DROP COLUMN "portrait_id";
  ALTER TABLE "judges" DROP COLUMN "portrait_credit";
  ALTER TABLE "judges" DROP COLUMN "portrait_licence";
  ALTER TABLE "judges" DROP COLUMN "portrait_source";
  DROP TYPE "public"."enum_judges_portrait_licence";`)
}
