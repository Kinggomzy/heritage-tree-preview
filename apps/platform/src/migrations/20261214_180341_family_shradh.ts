import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "shradh_records" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"person_handle" varchar NOT NULL,
  	"kind" varchar NOT NULL,
  	"date" varchar NOT NULL,
  	"place" varchar,
  	"performed_by" varchar,
  	"people" jsonb,
  	"officiant" varchar,
  	"rites" jsonb,
  	"food" varchar,
  	"notes" varchar,
  	"created_by" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shradh_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"person_handle" varchar NOT NULL,
  	"month" numeric,
  	"tithi" numeric,
  	"contacts" jsonb,
  	"reminders_off" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reminder_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "photo_details" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"media_handle" varchar NOT NULL,
  	"year" numeric,
  	"month" numeric,
  	"day" numeric,
  	"audience" varchar NOT NULL,
  	"owner_id" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "merge_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"source_tree_id" varchar NOT NULL,
  	"target_tree_id" varchar,
  	"code_hash" varchar NOT NULL,
  	"status" varchar NOT NULL,
  	"scope" jsonb,
  	"matches" jsonb,
  	"result" jsonb,
  	"offered_by" varchar NOT NULL,
  	"requested_by" varchar,
  	"approved_by" varchar,
  	"expires_at" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "feedback" ADD COLUMN "message" varchar;
  ALTER TABLE "feedback" ADD COLUMN "rating" numeric;
  ALTER TABLE "feedback" ADD COLUMN "page" varchar;
  ALTER TABLE "notification_preferences" ADD COLUMN "shradh_reminders" boolean DEFAULT true;
  ALTER TABLE "notification_preferences" ADD COLUMN "whatsapp_number" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shradh_records_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shradh_settings_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reminder_log_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "photo_details_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "merge_requests_id" integer;
  CREATE INDEX "shradh_records_tree_id_idx" ON "shradh_records" USING btree ("tree_id");
  CREATE INDEX "shradh_records_person_handle_idx" ON "shradh_records" USING btree ("person_handle");
  CREATE INDEX "shradh_records_updated_at_idx" ON "shradh_records" USING btree ("updated_at");
  CREATE INDEX "shradh_records_created_at_idx" ON "shradh_records" USING btree ("created_at");
  CREATE UNIQUE INDEX "shradh_settings_key_idx" ON "shradh_settings" USING btree ("key");
  CREATE INDEX "shradh_settings_tree_id_idx" ON "shradh_settings" USING btree ("tree_id");
  CREATE INDEX "shradh_settings_updated_at_idx" ON "shradh_settings" USING btree ("updated_at");
  CREATE INDEX "shradh_settings_created_at_idx" ON "shradh_settings" USING btree ("created_at");
  CREATE UNIQUE INDEX "reminder_log_key_idx" ON "reminder_log" USING btree ("key");
  CREATE INDEX "reminder_log_tree_id_idx" ON "reminder_log" USING btree ("tree_id");
  CREATE INDEX "reminder_log_updated_at_idx" ON "reminder_log" USING btree ("updated_at");
  CREATE INDEX "reminder_log_created_at_idx" ON "reminder_log" USING btree ("created_at");
  CREATE UNIQUE INDEX "photo_details_key_idx" ON "photo_details" USING btree ("key");
  CREATE INDEX "photo_details_tree_id_idx" ON "photo_details" USING btree ("tree_id");
  CREATE INDEX "photo_details_media_handle_idx" ON "photo_details" USING btree ("media_handle");
  CREATE INDEX "photo_details_updated_at_idx" ON "photo_details" USING btree ("updated_at");
  CREATE INDEX "photo_details_created_at_idx" ON "photo_details" USING btree ("created_at");
  CREATE INDEX "merge_requests_source_tree_id_idx" ON "merge_requests" USING btree ("source_tree_id");
  CREATE INDEX "merge_requests_target_tree_id_idx" ON "merge_requests" USING btree ("target_tree_id");
  CREATE UNIQUE INDEX "merge_requests_code_hash_idx" ON "merge_requests" USING btree ("code_hash");
  CREATE INDEX "merge_requests_updated_at_idx" ON "merge_requests" USING btree ("updated_at");
  CREATE INDEX "merge_requests_created_at_idx" ON "merge_requests" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shradh_records_fk" FOREIGN KEY ("shradh_records_id") REFERENCES "public"."shradh_records"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shradh_settings_fk" FOREIGN KEY ("shradh_settings_id") REFERENCES "public"."shradh_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reminder_log_fk" FOREIGN KEY ("reminder_log_id") REFERENCES "public"."reminder_log"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_photo_details_fk" FOREIGN KEY ("photo_details_id") REFERENCES "public"."photo_details"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_merge_requests_fk" FOREIGN KEY ("merge_requests_id") REFERENCES "public"."merge_requests"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_shradh_records_id_idx" ON "payload_locked_documents_rels" USING btree ("shradh_records_id");
  CREATE INDEX "payload_locked_documents_rels_shradh_settings_id_idx" ON "payload_locked_documents_rels" USING btree ("shradh_settings_id");
  CREATE INDEX "payload_locked_documents_rels_reminder_log_id_idx" ON "payload_locked_documents_rels" USING btree ("reminder_log_id");
  CREATE INDEX "payload_locked_documents_rels_photo_details_id_idx" ON "payload_locked_documents_rels" USING btree ("photo_details_id");
  CREATE INDEX "payload_locked_documents_rels_merge_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("merge_requests_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shradh_records" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shradh_settings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reminder_log" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "photo_details" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "merge_requests" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "shradh_records" CASCADE;
  DROP TABLE "shradh_settings" CASCADE;
  DROP TABLE "reminder_log" CASCADE;
  DROP TABLE "photo_details" CASCADE;
  DROP TABLE "merge_requests" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_shradh_records_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_shradh_settings_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_reminder_log_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_photo_details_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_merge_requests_fk";
  
  DROP INDEX "payload_locked_documents_rels_shradh_records_id_idx";
  DROP INDEX "payload_locked_documents_rels_shradh_settings_id_idx";
  DROP INDEX "payload_locked_documents_rels_reminder_log_id_idx";
  DROP INDEX "payload_locked_documents_rels_photo_details_id_idx";
  DROP INDEX "payload_locked_documents_rels_merge_requests_id_idx";
  ALTER TABLE "feedback" DROP COLUMN "message";
  ALTER TABLE "feedback" DROP COLUMN "rating";
  ALTER TABLE "feedback" DROP COLUMN "page";
  ALTER TABLE "notification_preferences" DROP COLUMN "shradh_reminders";
  ALTER TABLE "notification_preferences" DROP COLUMN "whatsapp_number";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "shradh_records_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "shradh_settings_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reminder_log_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "photo_details_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "merge_requests_id";`);
}
