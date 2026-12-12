import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Consent and the first-party event log (eng review D15, OV-14). App-owned tables:
 * events are only written through src/lib/events, which inserts a row only when the
 * reader's consent row says yes.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "reader_consent" (
      "reader_id" text PRIMARY KEY REFERENCES "reader" ("id") ON DELETE CASCADE,
      "usage_events" boolean NOT NULL,
      "notice_version" text NOT NULL,
      "decided_at" timestamptz DEFAULT now() NOT NULL
    );
    CREATE TABLE IF NOT EXISTS "reader_events" (
      "id" bigserial PRIMARY KEY,
      "reader_id" text NOT NULL REFERENCES "reader" ("id") ON DELETE CASCADE,
      "kind" text NOT NULL CHECK ("kind" IN ('session_start', 'brief_view', 'paragraph_view', 'audio_progress', 'case_finished')),
      "judgment_id" integer REFERENCES "judgments" ("id") ON DELETE CASCADE,
      "anchor" text,
      "value" integer,
      "created_at" timestamptz DEFAULT now() NOT NULL
    );
    CREATE INDEX IF NOT EXISTS "reader_events_reader_time_idx" ON "reader_events" ("reader_id", "created_at");
    CREATE INDEX IF NOT EXISTS "reader_events_kind_time_idx" ON "reader_events" ("kind", "created_at");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "reader_events";
    DROP TABLE IF EXISTS "reader_consent";
  `)
}
