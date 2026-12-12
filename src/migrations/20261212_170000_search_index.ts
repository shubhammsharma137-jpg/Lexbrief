import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Full-text search (eng review, Section 1): a stored tsvector on paragraph text and on
 * judgment titles, with GIN indexes. Written by hand; Payload's schema does not model
 * generated columns, so its diffs leave them alone.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "paragraphs" ADD COLUMN IF NOT EXISTS "search" tsvector
      GENERATED ALWAYS AS (to_tsvector('english', left("text", 200000))) STORED;
    CREATE INDEX IF NOT EXISTS "paragraphs_search_idx" ON "paragraphs" USING gin ("search");
    ALTER TABLE "judgments" ADD COLUMN IF NOT EXISTS "search" tsvector
      GENERATED ALWAYS AS (to_tsvector('english', coalesce("title", '') || ' ' || coalesce("full_title", ''))) STORED;
    CREATE INDEX IF NOT EXISTS "judgments_search_idx" ON "judgments" USING gin ("search");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "paragraphs_search_idx";
    ALTER TABLE "paragraphs" DROP COLUMN IF EXISTS "search";
    DROP INDEX IF EXISTS "judgments_search_idx";
    ALTER TABLE "judgments" DROP COLUMN IF EXISTS "search";
  `)
}
