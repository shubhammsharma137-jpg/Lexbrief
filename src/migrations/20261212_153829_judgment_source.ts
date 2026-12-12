import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "judgments" ADD COLUMN "source_data_path" varchar;
  ALTER TABLE "judgments" ADD COLUMN "source_headnote" varchar;
  ALTER TABLE "judgments" ADD COLUMN "source_import_notes" varchar;
  ALTER TABLE "judgments" ADD COLUMN "source_imported_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "judgments" DROP COLUMN "source_data_path";
  ALTER TABLE "judgments" DROP COLUMN "source_headnote";
  ALTER TABLE "judgments" DROP COLUMN "source_import_notes";
  ALTER TABLE "judgments" DROP COLUMN "source_imported_at";`)
}
