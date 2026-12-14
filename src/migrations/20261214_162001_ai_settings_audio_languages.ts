import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_audio_briefs_language" AS ENUM('en', 'hi', 'ta');
  CREATE TYPE "public"."enum_ai_settings_speech_languages" AS ENUM('en', 'hi', 'ta');
  CREATE TYPE "public"."enum_ai_settings_translation_provider" AS ENUM('none', 'selfHosted', 'sarvam');
  CREATE TYPE "public"."enum_ai_settings_speech_provider" AS ENUM('none', 'selfHosted', 'sarvam');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'generateAudio';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'generateAudio';
  CREATE TABLE "ai_settings_speech_languages" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_ai_settings_speech_languages",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "ai_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"translation_provider" "enum_ai_settings_translation_provider" DEFAULT 'none' NOT NULL,
  	"translation_base_url" varchar,
  	"translation_model" varchar DEFAULT 'sarvam-translate:v1',
  	"translation_api_key_stored" varchar,
  	"speech_provider" "enum_ai_settings_speech_provider" DEFAULT 'none' NOT NULL,
  	"speech_base_url" varchar,
  	"speech_model" varchar DEFAULT 'bulbul:v3',
  	"speech_voice_en" varchar,
  	"speech_voice_hi" varchar,
  	"speech_voice_ta" varchar,
  	"speech_api_key_stored" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  DROP INDEX "audio_briefs_judgment_idx";
  ALTER TABLE "audio_briefs" ADD COLUMN "language" "enum_audio_briefs_language" DEFAULT 'en' NOT NULL;
  ALTER TABLE "audio_briefs" ADD COLUMN "script_hash" varchar;
  ALTER TABLE "ai_settings_speech_languages" ADD CONSTRAINT "ai_settings_speech_languages_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."ai_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "ai_settings_speech_languages_order_idx" ON "ai_settings_speech_languages" USING btree ("order");
  CREATE INDEX "ai_settings_speech_languages_parent_idx" ON "ai_settings_speech_languages" USING btree ("parent_id");
  CREATE UNIQUE INDEX "judgment_language_idx" ON "audio_briefs" USING btree ("judgment_id","language");
  CREATE INDEX "audio_briefs_judgment_idx" ON "audio_briefs" USING btree ("judgment_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ai_settings_speech_languages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ai_settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ai_settings_speech_languages" CASCADE;
  DROP TABLE "ai_settings" CASCADE;
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'fetchNewJudgments');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'fetchNewJudgments');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "judgment_language_idx";
  DROP INDEX "audio_briefs_judgment_idx";
  CREATE UNIQUE INDEX "audio_briefs_judgment_idx" ON "audio_briefs" USING btree ("judgment_id");
  ALTER TABLE "audio_briefs" DROP COLUMN "language";
  ALTER TABLE "audio_briefs" DROP COLUMN "script_hash";
  DROP TYPE "public"."enum_audio_briefs_language";
  DROP TYPE "public"."enum_ai_settings_speech_languages";
  DROP TYPE "public"."enum_ai_settings_translation_provider";
  DROP TYPE "public"."enum_ai_settings_speech_provider";`)
}
