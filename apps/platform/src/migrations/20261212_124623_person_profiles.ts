import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "person_profiles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"person_handle" varchar NOT NULL,
  	"user_id" varchar,
  	"entries" jsonb,
  	"privacy" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "photo_likes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"media_handle" varchar NOT NULL,
  	"user_id" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "media_uploads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"media_handle" varchar NOT NULL,
  	"user_id" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "person_profiles_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "photo_likes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "media_uploads_id" integer;
  CREATE UNIQUE INDEX "person_profiles_key_idx" ON "person_profiles" USING btree ("key");
  CREATE INDEX "person_profiles_tree_id_idx" ON "person_profiles" USING btree ("tree_id");
  CREATE INDEX "person_profiles_user_id_idx" ON "person_profiles" USING btree ("user_id");
  CREATE INDEX "person_profiles_updated_at_idx" ON "person_profiles" USING btree ("updated_at");
  CREATE INDEX "person_profiles_created_at_idx" ON "person_profiles" USING btree ("created_at");
  CREATE UNIQUE INDEX "photo_likes_key_idx" ON "photo_likes" USING btree ("key");
  CREATE INDEX "photo_likes_tree_id_idx" ON "photo_likes" USING btree ("tree_id");
  CREATE INDEX "photo_likes_media_handle_idx" ON "photo_likes" USING btree ("media_handle");
  CREATE INDEX "photo_likes_updated_at_idx" ON "photo_likes" USING btree ("updated_at");
  CREATE INDEX "photo_likes_created_at_idx" ON "photo_likes" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_uploads_key_idx" ON "media_uploads" USING btree ("key");
  CREATE INDEX "media_uploads_tree_id_idx" ON "media_uploads" USING btree ("tree_id");
  CREATE INDEX "media_uploads_user_id_idx" ON "media_uploads" USING btree ("user_id");
  CREATE INDEX "media_uploads_updated_at_idx" ON "media_uploads" USING btree ("updated_at");
  CREATE INDEX "media_uploads_created_at_idx" ON "media_uploads" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_person_profiles_fk" FOREIGN KEY ("person_profiles_id") REFERENCES "public"."person_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_photo_likes_fk" FOREIGN KEY ("photo_likes_id") REFERENCES "public"."photo_likes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_uploads_fk" FOREIGN KEY ("media_uploads_id") REFERENCES "public"."media_uploads"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_person_profiles_id_idx" ON "payload_locked_documents_rels" USING btree ("person_profiles_id");
  CREATE INDEX "payload_locked_documents_rels_photo_likes_id_idx" ON "payload_locked_documents_rels" USING btree ("photo_likes_id");
  CREATE INDEX "payload_locked_documents_rels_media_uploads_id_idx" ON "payload_locked_documents_rels" USING btree ("media_uploads_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "person_profiles" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "photo_likes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "media_uploads" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "person_profiles" CASCADE;
  DROP TABLE "photo_likes" CASCADE;
  DROP TABLE "media_uploads" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_person_profiles_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_photo_likes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_media_uploads_fk";
  
  DROP INDEX "payload_locked_documents_rels_person_profiles_id_idx";
  DROP INDEX "payload_locked_documents_rels_photo_likes_id_idx";
  DROP INDEX "payload_locked_documents_rels_media_uploads_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "person_profiles_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "photo_likes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "media_uploads_id";`);
}
