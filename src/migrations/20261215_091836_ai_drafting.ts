import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_judgments_drafting_status" AS ENUM('queued', 'running', 'done', 'failed');
  CREATE TYPE "public"."enum_ai_usage_kind" AS ENUM('draft', 'capAlert');
  CREATE TYPE "public"."enum_ai_settings_drafting_provider" AS ENUM('none', 'anthropic');
  CREATE TYPE "public"."enum_ai_settings_drafting_model" AS ENUM('claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'draftBrief';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'draftBrief';
  CREATE TABLE "ai_usage" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"kind" "enum_ai_usage_kind" NOT NULL,
  	"day" varchar NOT NULL,
  	"judgment_id" integer,
  	"model" varchar,
  	"input_tokens" numeric DEFAULT 0,
  	"output_tokens" numeric DEFAULT 0,
  	"cache_read_tokens" numeric DEFAULT 0,
  	"cost_usd" numeric DEFAULT 0,
  	"cost_inr" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "judgments" ADD COLUMN "drafting_status" "enum_judgments_drafting_status";
  ALTER TABLE "judgments" ADD COLUMN "drafting_requested_at" timestamp(3) with time zone;
  ALTER TABLE "judgments" ADD COLUMN "drafting_message" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ai_usage_id" integer;
  ALTER TABLE "ai_settings" ADD COLUMN "drafting_provider" "enum_ai_settings_drafting_provider" DEFAULT 'none' NOT NULL;
  ALTER TABLE "ai_settings" ADD COLUMN "drafting_model" "enum_ai_settings_drafting_model" DEFAULT 'claude-sonnet-5-5';
  ALTER TABLE "ai_settings" ADD COLUMN "drafting_daily_cap_inr" numeric DEFAULT 500 NOT NULL;
  ALTER TABLE "ai_settings" ADD COLUMN "drafting_usd_to_inr" numeric DEFAULT 86 NOT NULL;
  ALTER TABLE "ai_settings" ADD COLUMN "drafting_alert_email" varchar;
  ALTER TABLE "ai_settings" ADD COLUMN "drafting_api_key_stored" varchar;
  ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_judgment_id_judgments_id_fk" FOREIGN KEY ("judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "ai_usage_kind_idx" ON "ai_usage" USING btree ("kind");
  CREATE INDEX "ai_usage_day_idx" ON "ai_usage" USING btree ("day");
  CREATE INDEX "ai_usage_judgment_idx" ON "ai_usage" USING btree ("judgment_id");
  CREATE INDEX "ai_usage_updated_at_idx" ON "ai_usage" USING btree ("updated_at");
  CREATE INDEX "ai_usage_created_at_idx" ON "ai_usage" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ai_usage_fk" FOREIGN KEY ("ai_usage_id") REFERENCES "public"."ai_usage"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_ai_usage_id_idx" ON "payload_locked_documents_rels" USING btree ("ai_usage_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ai_usage" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ai_usage" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ai_usage_fk";
  
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'fetchNewJudgments', 'generateAudio');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'fetchNewJudgments', 'generateAudio');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "payload_locked_documents_rels_ai_usage_id_idx";
  ALTER TABLE "judgments" DROP COLUMN "drafting_status";
  ALTER TABLE "judgments" DROP COLUMN "drafting_requested_at";
  ALTER TABLE "judgments" DROP COLUMN "drafting_message";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ai_usage_id";
  ALTER TABLE "ai_settings" DROP COLUMN "drafting_provider";
  ALTER TABLE "ai_settings" DROP COLUMN "drafting_model";
  ALTER TABLE "ai_settings" DROP COLUMN "drafting_daily_cap_inr";
  ALTER TABLE "ai_settings" DROP COLUMN "drafting_usd_to_inr";
  ALTER TABLE "ai_settings" DROP COLUMN "drafting_alert_email";
  ALTER TABLE "ai_settings" DROP COLUMN "drafting_api_key_stored";
  DROP TYPE "public"."enum_judgments_drafting_status";
  DROP TYPE "public"."enum_ai_usage_kind";
  DROP TYPE "public"."enum_ai_settings_drafting_provider";
  DROP TYPE "public"."enum_ai_settings_drafting_model";`)
}
