import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Reader accounts (Better Auth, eng review D7) and the reader library (saves and notes).
 * These tables belong to app code, not Payload: Payload never reads them, and the
 * library is only reached through src/lib/library, which checks the owner on every query.
 * SQL for the reader_* tables comes from Better Auth's own migration compiler.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "reader" ("id" text NOT NULL PRIMARY KEY, "name" text NOT NULL, "email" text NOT NULL UNIQUE, "emailVerified" boolean NOT NULL, "image" text, "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL, "updatedAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL);
    CREATE TABLE IF NOT EXISTS "reader_session" ("id" text NOT NULL PRIMARY KEY, "expiresAt" timestamptz NOT NULL, "token" text NOT NULL UNIQUE, "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL, "updatedAt" timestamptz NOT NULL, "ipAddress" text, "userAgent" text, "userId" text NOT NULL REFERENCES "reader" ("id") ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS "reader_account" ("id" text NOT NULL PRIMARY KEY, "accountId" text NOT NULL, "providerId" text NOT NULL, "userId" text NOT NULL REFERENCES "reader" ("id") ON DELETE CASCADE, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL, "updatedAt" timestamptz NOT NULL);
    CREATE TABLE IF NOT EXISTS "reader_verification" ("id" text NOT NULL PRIMARY KEY, "identifier" text NOT NULL, "value" text NOT NULL, "expiresAt" timestamptz NOT NULL, "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL, "updatedAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL);
    CREATE INDEX IF NOT EXISTS "reader_session_userId_idx" ON "reader_session" ("userId");
    CREATE INDEX IF NOT EXISTS "reader_account_userId_idx" ON "reader_account" ("userId");
    CREATE INDEX IF NOT EXISTS "reader_verification_identifier_idx" ON "reader_verification" ("identifier");

    CREATE TABLE IF NOT EXISTS "library_saves" (
      "reader_id" text NOT NULL REFERENCES "reader" ("id") ON DELETE CASCADE,
      "judgment_id" integer NOT NULL REFERENCES "judgments" ("id") ON DELETE CASCADE,
      "created_at" timestamptz DEFAULT now() NOT NULL,
      PRIMARY KEY ("reader_id", "judgment_id")
    );
    CREATE TABLE IF NOT EXISTS "library_notes" (
      "id" serial PRIMARY KEY,
      "reader_id" text NOT NULL REFERENCES "reader" ("id") ON DELETE CASCADE,
      "judgment_id" integer NOT NULL REFERENCES "judgments" ("id") ON DELETE CASCADE,
      "anchor" text,
      "body" text NOT NULL CHECK (length("body") BETWEEN 1 AND 5000),
      "created_at" timestamptz DEFAULT now() NOT NULL,
      "updated_at" timestamptz DEFAULT now() NOT NULL
    );
    CREATE INDEX IF NOT EXISTS "library_notes_owner_idx" ON "library_notes" ("reader_id", "judgment_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "library_notes";
    DROP TABLE IF EXISTS "library_saves";
    DROP TABLE IF EXISTS "reader_verification";
    DROP TABLE IF EXISTS "reader_account";
    DROP TABLE IF EXISTS "reader_session";
    DROP TABLE IF EXISTS "reader";
  `)
}
