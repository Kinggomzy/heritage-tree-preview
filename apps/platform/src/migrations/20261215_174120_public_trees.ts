import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_person_publicity_level" AS ENUM('public', 'placeholder', 'hidden');
  CREATE TABLE "person_publicity" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"tree_id" varchar NOT NULL,
  	"person_handle" varchar NOT NULL,
  	"level" "enum_person_publicity_level" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "family_trees" ADD COLUMN "public_listing_listed" boolean DEFAULT false;
  ALTER TABLE "family_trees" ADD COLUMN "public_listing_tagline" varchar;
  ALTER TABLE "family_trees" ADD COLUMN "public_listing_featured" boolean DEFAULT false;
  ALTER TABLE "family_trees" ADD COLUMN "public_listing_featured_order" numeric;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "person_publicity_id" integer;
  CREATE UNIQUE INDEX "person_publicity_key_idx" ON "person_publicity" USING btree ("key");
  CREATE INDEX "person_publicity_tree_id_idx" ON "person_publicity" USING btree ("tree_id");
  CREATE INDEX "person_publicity_updated_at_idx" ON "person_publicity" USING btree ("updated_at");
  CREATE INDEX "person_publicity_created_at_idx" ON "person_publicity" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_person_publicity_fk" FOREIGN KEY ("person_publicity_id") REFERENCES "public"."person_publicity"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_person_publicity_id_idx" ON "payload_locked_documents_rels" USING btree ("person_publicity_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "person_publicity" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "person_publicity" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_person_publicity_fk";
  
  DROP INDEX "payload_locked_documents_rels_person_publicity_id_idx";
  ALTER TABLE "family_trees" DROP COLUMN "public_listing_listed";
  ALTER TABLE "family_trees" DROP COLUMN "public_listing_tagline";
  ALTER TABLE "family_trees" DROP COLUMN "public_listing_featured";
  ALTER TABLE "family_trees" DROP COLUMN "public_listing_featured_order";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "person_publicity_id";
  DROP TYPE "public"."enum_person_publicity_level";`);
}
