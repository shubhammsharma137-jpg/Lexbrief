import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_judgments_citations_reporter" AS ENUM('SCC', 'AIR', 'SCR', 'neutral', 'other');
  CREATE TYPE "public"."enum_judgments_visibility" AS ENUM('hidden', 'published');
  CREATE TYPE "public"."enum_opinions_kind" AS ENUM('majority', 'concurring', 'dissenting', 'partly_dissenting', 'per_curiam');
  CREATE TYPE "public"."enum_briefs_status" AS ENUM('ingested', 'ai_draft', 'in_review', 'verified', 'flagged');
  CREATE TYPE "public"."enum__briefs_v_version_status" AS ENUM('ingested', 'ai_draft', 'in_review', 'verified', 'flagged');
  CREATE TYPE "public"."enum_judges_honorific" AS ENUM('CJI', 'J');
  CREATE TABLE "judgments_citations" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"reporter" "enum_judgments_citations_reporter" NOT NULL
  );
  
  CREATE TABLE "judgments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"full_title" varchar,
  	"case_number" varchar,
  	"court_id" integer NOT NULL,
  	"decision_date" timestamp(3) with time zone NOT NULL,
  	"source_url" varchar,
  	"visibility" "enum_judgments_visibility" DEFAULT 'hidden' NOT NULL,
  	"sensitive" boolean DEFAULT false,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "judgments_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"judges_id" integer,
  	"subjects_id" integer,
  	"statutes_id" integer,
  	"judgments_id" integer
  );
  
  CREATE TABLE "opinions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"judgment_id" integer NOT NULL,
  	"index" numeric NOT NULL,
  	"kind" "enum_opinions_kind" NOT NULL,
  	"label" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "opinions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"judges_id" integer
  );
  
  CREATE TABLE "paragraphs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"judgment_id" integer NOT NULL,
  	"opinion_index" numeric NOT NULL,
  	"number" numeric NOT NULL,
  	"anchor" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"is_key" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "briefs_issues" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "briefs_ratio" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"anchors" varchar
  );
  
  CREATE TABLE "briefs_obiter" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"anchors" varchar
  );
  
  CREATE TABLE "briefs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"judgment_id" integer NOT NULL,
  	"judgment_title" varchar,
  	"status" "enum_briefs_status" DEFAULT 'ingested' NOT NULL,
  	"summary" varchar,
  	"facts" varchar,
  	"holding" varchar,
  	"audio_script" varchar,
  	"reviewed_by_id" integer,
  	"verified_at" timestamp(3) with time zone,
  	"draft_model" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_briefs_v_version_issues" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_briefs_v_version_ratio" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"anchors" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_briefs_v_version_obiter" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"anchors" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_briefs_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_judgment_id" integer NOT NULL,
  	"version_judgment_title" varchar,
  	"version_status" "enum__briefs_v_version_status" DEFAULT 'ingested' NOT NULL,
  	"version_summary" varchar,
  	"version_facts" varchar,
  	"version_holding" varchar,
  	"version_audio_script" varchar,
  	"version_reviewed_by_id" integer,
  	"version_verified_at" timestamp(3) with time zone,
  	"version_draft_model" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "audio_briefs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"judgment_id" integer NOT NULL,
  	"url" varchar NOT NULL,
  	"duration_seconds" numeric NOT NULL,
  	"voice" varchar,
  	"sentences" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tracks_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"judgment_id" integer NOT NULL,
  	"note" varchar
  );
  
  CREATE TABLE "tracks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"subject_id" integer,
  	"description" varchar,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "error_reports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"judgment_id" integer NOT NULL,
  	"anchor" varchar,
  	"message" varchar NOT NULL,
  	"resolved" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "courts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"short_name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "judges" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"honorific" "enum_judges_honorific" DEFAULT 'J',
  	"court_id" integer,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "subjects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "statutes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"short_title" varchar,
  	"year" numeric,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "judgments_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "opinions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "paragraphs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "briefs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "audio_briefs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tracks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "error_reports_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "courts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "judges_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "subjects_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "statutes_id" integer;
  ALTER TABLE "judgments_citations" ADD CONSTRAINT "judgments_citations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."judgments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "judgments" ADD CONSTRAINT "judgments_court_id_courts_id_fk" FOREIGN KEY ("court_id") REFERENCES "public"."courts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "judgments_rels" ADD CONSTRAINT "judgments_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."judgments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "judgments_rels" ADD CONSTRAINT "judgments_rels_judges_fk" FOREIGN KEY ("judges_id") REFERENCES "public"."judges"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "judgments_rels" ADD CONSTRAINT "judgments_rels_subjects_fk" FOREIGN KEY ("subjects_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "judgments_rels" ADD CONSTRAINT "judgments_rels_statutes_fk" FOREIGN KEY ("statutes_id") REFERENCES "public"."statutes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "judgments_rels" ADD CONSTRAINT "judgments_rels_judgments_fk" FOREIGN KEY ("judgments_id") REFERENCES "public"."judgments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "opinions" ADD CONSTRAINT "opinions_judgment_id_judgments_id_fk" FOREIGN KEY ("judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "opinions_rels" ADD CONSTRAINT "opinions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."opinions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "opinions_rels" ADD CONSTRAINT "opinions_rels_judges_fk" FOREIGN KEY ("judges_id") REFERENCES "public"."judges"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "paragraphs" ADD CONSTRAINT "paragraphs_judgment_id_judgments_id_fk" FOREIGN KEY ("judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "briefs_issues" ADD CONSTRAINT "briefs_issues_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."briefs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "briefs_ratio" ADD CONSTRAINT "briefs_ratio_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."briefs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "briefs_obiter" ADD CONSTRAINT "briefs_obiter_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."briefs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "briefs" ADD CONSTRAINT "briefs_judgment_id_judgments_id_fk" FOREIGN KEY ("judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "briefs" ADD CONSTRAINT "briefs_reviewed_by_id_staff_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_briefs_v_version_issues" ADD CONSTRAINT "_briefs_v_version_issues_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_briefs_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_briefs_v_version_ratio" ADD CONSTRAINT "_briefs_v_version_ratio_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_briefs_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_briefs_v_version_obiter" ADD CONSTRAINT "_briefs_v_version_obiter_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_briefs_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_briefs_v" ADD CONSTRAINT "_briefs_v_parent_id_briefs_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."briefs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_briefs_v" ADD CONSTRAINT "_briefs_v_version_judgment_id_judgments_id_fk" FOREIGN KEY ("version_judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_briefs_v" ADD CONSTRAINT "_briefs_v_version_reviewed_by_id_staff_id_fk" FOREIGN KEY ("version_reviewed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "audio_briefs" ADD CONSTRAINT "audio_briefs_judgment_id_judgments_id_fk" FOREIGN KEY ("judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tracks_items" ADD CONSTRAINT "tracks_items_judgment_id_judgments_id_fk" FOREIGN KEY ("judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tracks_items" ADD CONSTRAINT "tracks_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tracks" ADD CONSTRAINT "tracks_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_judgment_id_judgments_id_fk" FOREIGN KEY ("judgment_id") REFERENCES "public"."judgments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "judges" ADD CONSTRAINT "judges_court_id_courts_id_fk" FOREIGN KEY ("court_id") REFERENCES "public"."courts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "judgments_citations_order_idx" ON "judgments_citations" USING btree ("_order");
  CREATE INDEX "judgments_citations_parent_id_idx" ON "judgments_citations" USING btree ("_parent_id");
  CREATE INDEX "judgments_court_idx" ON "judgments" USING btree ("court_id");
  CREATE UNIQUE INDEX "judgments_slug_idx" ON "judgments" USING btree ("slug");
  CREATE INDEX "judgments_updated_at_idx" ON "judgments" USING btree ("updated_at");
  CREATE INDEX "judgments_created_at_idx" ON "judgments" USING btree ("created_at");
  CREATE INDEX "judgments_rels_order_idx" ON "judgments_rels" USING btree ("order");
  CREATE INDEX "judgments_rels_parent_idx" ON "judgments_rels" USING btree ("parent_id");
  CREATE INDEX "judgments_rels_path_idx" ON "judgments_rels" USING btree ("path");
  CREATE INDEX "judgments_rels_judges_id_idx" ON "judgments_rels" USING btree ("judges_id");
  CREATE INDEX "judgments_rels_subjects_id_idx" ON "judgments_rels" USING btree ("subjects_id");
  CREATE INDEX "judgments_rels_statutes_id_idx" ON "judgments_rels" USING btree ("statutes_id");
  CREATE INDEX "judgments_rels_judgments_id_idx" ON "judgments_rels" USING btree ("judgments_id");
  CREATE INDEX "opinions_judgment_idx" ON "opinions" USING btree ("judgment_id");
  CREATE INDEX "opinions_updated_at_idx" ON "opinions" USING btree ("updated_at");
  CREATE INDEX "opinions_created_at_idx" ON "opinions" USING btree ("created_at");
  CREATE INDEX "opinions_rels_order_idx" ON "opinions_rels" USING btree ("order");
  CREATE INDEX "opinions_rels_parent_idx" ON "opinions_rels" USING btree ("parent_id");
  CREATE INDEX "opinions_rels_path_idx" ON "opinions_rels" USING btree ("path");
  CREATE INDEX "opinions_rels_judges_id_idx" ON "opinions_rels" USING btree ("judges_id");
  CREATE INDEX "paragraphs_judgment_idx" ON "paragraphs" USING btree ("judgment_id");
  CREATE INDEX "paragraphs_updated_at_idx" ON "paragraphs" USING btree ("updated_at");
  CREATE INDEX "paragraphs_created_at_idx" ON "paragraphs" USING btree ("created_at");
  CREATE UNIQUE INDEX "judgment_anchor_idx" ON "paragraphs" USING btree ("judgment_id","anchor");
  CREATE INDEX "briefs_issues_order_idx" ON "briefs_issues" USING btree ("_order");
  CREATE INDEX "briefs_issues_parent_id_idx" ON "briefs_issues" USING btree ("_parent_id");
  CREATE INDEX "briefs_ratio_order_idx" ON "briefs_ratio" USING btree ("_order");
  CREATE INDEX "briefs_ratio_parent_id_idx" ON "briefs_ratio" USING btree ("_parent_id");
  CREATE INDEX "briefs_obiter_order_idx" ON "briefs_obiter" USING btree ("_order");
  CREATE INDEX "briefs_obiter_parent_id_idx" ON "briefs_obiter" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "briefs_judgment_idx" ON "briefs" USING btree ("judgment_id");
  CREATE INDEX "briefs_reviewed_by_idx" ON "briefs" USING btree ("reviewed_by_id");
  CREATE INDEX "briefs_updated_at_idx" ON "briefs" USING btree ("updated_at");
  CREATE INDEX "briefs_created_at_idx" ON "briefs" USING btree ("created_at");
  CREATE INDEX "_briefs_v_version_issues_order_idx" ON "_briefs_v_version_issues" USING btree ("_order");
  CREATE INDEX "_briefs_v_version_issues_parent_id_idx" ON "_briefs_v_version_issues" USING btree ("_parent_id");
  CREATE INDEX "_briefs_v_version_ratio_order_idx" ON "_briefs_v_version_ratio" USING btree ("_order");
  CREATE INDEX "_briefs_v_version_ratio_parent_id_idx" ON "_briefs_v_version_ratio" USING btree ("_parent_id");
  CREATE INDEX "_briefs_v_version_obiter_order_idx" ON "_briefs_v_version_obiter" USING btree ("_order");
  CREATE INDEX "_briefs_v_version_obiter_parent_id_idx" ON "_briefs_v_version_obiter" USING btree ("_parent_id");
  CREATE INDEX "_briefs_v_parent_idx" ON "_briefs_v" USING btree ("parent_id");
  CREATE INDEX "_briefs_v_version_version_judgment_idx" ON "_briefs_v" USING btree ("version_judgment_id");
  CREATE INDEX "_briefs_v_version_version_reviewed_by_idx" ON "_briefs_v" USING btree ("version_reviewed_by_id");
  CREATE INDEX "_briefs_v_version_version_updated_at_idx" ON "_briefs_v" USING btree ("version_updated_at");
  CREATE INDEX "_briefs_v_version_version_created_at_idx" ON "_briefs_v" USING btree ("version_created_at");
  CREATE INDEX "_briefs_v_created_at_idx" ON "_briefs_v" USING btree ("created_at");
  CREATE INDEX "_briefs_v_updated_at_idx" ON "_briefs_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "audio_briefs_judgment_idx" ON "audio_briefs" USING btree ("judgment_id");
  CREATE INDEX "audio_briefs_updated_at_idx" ON "audio_briefs" USING btree ("updated_at");
  CREATE INDEX "audio_briefs_created_at_idx" ON "audio_briefs" USING btree ("created_at");
  CREATE INDEX "tracks_items_order_idx" ON "tracks_items" USING btree ("_order");
  CREATE INDEX "tracks_items_parent_id_idx" ON "tracks_items" USING btree ("_parent_id");
  CREATE INDEX "tracks_items_judgment_idx" ON "tracks_items" USING btree ("judgment_id");
  CREATE INDEX "tracks_subject_idx" ON "tracks" USING btree ("subject_id");
  CREATE UNIQUE INDEX "tracks_slug_idx" ON "tracks" USING btree ("slug");
  CREATE INDEX "tracks_updated_at_idx" ON "tracks" USING btree ("updated_at");
  CREATE INDEX "tracks_created_at_idx" ON "tracks" USING btree ("created_at");
  CREATE INDEX "error_reports_judgment_idx" ON "error_reports" USING btree ("judgment_id");
  CREATE INDEX "error_reports_updated_at_idx" ON "error_reports" USING btree ("updated_at");
  CREATE INDEX "error_reports_created_at_idx" ON "error_reports" USING btree ("created_at");
  CREATE UNIQUE INDEX "courts_slug_idx" ON "courts" USING btree ("slug");
  CREATE INDEX "courts_updated_at_idx" ON "courts" USING btree ("updated_at");
  CREATE INDEX "courts_created_at_idx" ON "courts" USING btree ("created_at");
  CREATE INDEX "judges_court_idx" ON "judges" USING btree ("court_id");
  CREATE UNIQUE INDEX "judges_slug_idx" ON "judges" USING btree ("slug");
  CREATE INDEX "judges_updated_at_idx" ON "judges" USING btree ("updated_at");
  CREATE INDEX "judges_created_at_idx" ON "judges" USING btree ("created_at");
  CREATE UNIQUE INDEX "subjects_slug_idx" ON "subjects" USING btree ("slug");
  CREATE INDEX "subjects_updated_at_idx" ON "subjects" USING btree ("updated_at");
  CREATE INDEX "subjects_created_at_idx" ON "subjects" USING btree ("created_at");
  CREATE UNIQUE INDEX "statutes_slug_idx" ON "statutes" USING btree ("slug");
  CREATE INDEX "statutes_updated_at_idx" ON "statutes" USING btree ("updated_at");
  CREATE INDEX "statutes_created_at_idx" ON "statutes" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_judgments_fk" FOREIGN KEY ("judgments_id") REFERENCES "public"."judgments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_opinions_fk" FOREIGN KEY ("opinions_id") REFERENCES "public"."opinions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_paragraphs_fk" FOREIGN KEY ("paragraphs_id") REFERENCES "public"."paragraphs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_briefs_fk" FOREIGN KEY ("briefs_id") REFERENCES "public"."briefs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_audio_briefs_fk" FOREIGN KEY ("audio_briefs_id") REFERENCES "public"."audio_briefs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tracks_fk" FOREIGN KEY ("tracks_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_error_reports_fk" FOREIGN KEY ("error_reports_id") REFERENCES "public"."error_reports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_courts_fk" FOREIGN KEY ("courts_id") REFERENCES "public"."courts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_judges_fk" FOREIGN KEY ("judges_id") REFERENCES "public"."judges"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subjects_fk" FOREIGN KEY ("subjects_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_statutes_fk" FOREIGN KEY ("statutes_id") REFERENCES "public"."statutes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_judgments_id_idx" ON "payload_locked_documents_rels" USING btree ("judgments_id");
  CREATE INDEX "payload_locked_documents_rels_opinions_id_idx" ON "payload_locked_documents_rels" USING btree ("opinions_id");
  CREATE INDEX "payload_locked_documents_rels_paragraphs_id_idx" ON "payload_locked_documents_rels" USING btree ("paragraphs_id");
  CREATE INDEX "payload_locked_documents_rels_briefs_id_idx" ON "payload_locked_documents_rels" USING btree ("briefs_id");
  CREATE INDEX "payload_locked_documents_rels_audio_briefs_id_idx" ON "payload_locked_documents_rels" USING btree ("audio_briefs_id");
  CREATE INDEX "payload_locked_documents_rels_tracks_id_idx" ON "payload_locked_documents_rels" USING btree ("tracks_id");
  CREATE INDEX "payload_locked_documents_rels_error_reports_id_idx" ON "payload_locked_documents_rels" USING btree ("error_reports_id");
  CREATE INDEX "payload_locked_documents_rels_courts_id_idx" ON "payload_locked_documents_rels" USING btree ("courts_id");
  CREATE INDEX "payload_locked_documents_rels_judges_id_idx" ON "payload_locked_documents_rels" USING btree ("judges_id");
  CREATE INDEX "payload_locked_documents_rels_subjects_id_idx" ON "payload_locked_documents_rels" USING btree ("subjects_id");
  CREATE INDEX "payload_locked_documents_rels_statutes_id_idx" ON "payload_locked_documents_rels" USING btree ("statutes_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "judgments_citations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "judgments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "judgments_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "opinions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "opinions_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "paragraphs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "briefs_issues" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "briefs_ratio" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "briefs_obiter" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "briefs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_briefs_v_version_issues" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_briefs_v_version_ratio" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_briefs_v_version_obiter" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_briefs_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "audio_briefs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tracks_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tracks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "error_reports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "judges" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "subjects" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "statutes" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "judgments_citations" CASCADE;
  DROP TABLE "judgments" CASCADE;
  DROP TABLE "judgments_rels" CASCADE;
  DROP TABLE "opinions" CASCADE;
  DROP TABLE "opinions_rels" CASCADE;
  DROP TABLE "paragraphs" CASCADE;
  DROP TABLE "briefs_issues" CASCADE;
  DROP TABLE "briefs_ratio" CASCADE;
  DROP TABLE "briefs_obiter" CASCADE;
  DROP TABLE "briefs" CASCADE;
  DROP TABLE "_briefs_v_version_issues" CASCADE;
  DROP TABLE "_briefs_v_version_ratio" CASCADE;
  DROP TABLE "_briefs_v_version_obiter" CASCADE;
  DROP TABLE "_briefs_v" CASCADE;
  DROP TABLE "audio_briefs" CASCADE;
  DROP TABLE "tracks_items" CASCADE;
  DROP TABLE "tracks" CASCADE;
  DROP TABLE "error_reports" CASCADE;
  DROP TABLE "courts" CASCADE;
  DROP TABLE "judges" CASCADE;
  DROP TABLE "subjects" CASCADE;
  DROP TABLE "statutes" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_judgments_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_opinions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_paragraphs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_briefs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_audio_briefs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tracks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_error_reports_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_courts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_judges_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_subjects_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_statutes_fk";
  
  DROP INDEX "payload_locked_documents_rels_judgments_id_idx";
  DROP INDEX "payload_locked_documents_rels_opinions_id_idx";
  DROP INDEX "payload_locked_documents_rels_paragraphs_id_idx";
  DROP INDEX "payload_locked_documents_rels_briefs_id_idx";
  DROP INDEX "payload_locked_documents_rels_audio_briefs_id_idx";
  DROP INDEX "payload_locked_documents_rels_tracks_id_idx";
  DROP INDEX "payload_locked_documents_rels_error_reports_id_idx";
  DROP INDEX "payload_locked_documents_rels_courts_id_idx";
  DROP INDEX "payload_locked_documents_rels_judges_id_idx";
  DROP INDEX "payload_locked_documents_rels_subjects_id_idx";
  DROP INDEX "payload_locked_documents_rels_statutes_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "judgments_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "opinions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "paragraphs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "briefs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "audio_briefs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tracks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "error_reports_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "courts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "judges_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "subjects_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "statutes_id";
  DROP TYPE "public"."enum_judgments_citations_reporter";
  DROP TYPE "public"."enum_judgments_visibility";
  DROP TYPE "public"."enum_opinions_kind";
  DROP TYPE "public"."enum_briefs_status";
  DROP TYPE "public"."enum__briefs_v_version_status";
  DROP TYPE "public"."enum_judges_honorific";`)
}
