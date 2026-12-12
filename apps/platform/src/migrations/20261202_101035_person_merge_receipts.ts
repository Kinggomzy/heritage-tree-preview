import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_merge_operations_state" AS ENUM('dispatching', 'complete', 'rejected', 'uncertain');
  CREATE TABLE "merge_operations" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" varchar NOT NULL,
    "tree_id" varchar NOT NULL,
    "actor_user_id" varchar NOT NULL,
    "primary_handle" varchar NOT NULL,
    "duplicate_handle" varchar NOT NULL,
    "state" "enum_merge_operations_state" NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "merge_operations_id" integer;
  CREATE UNIQUE INDEX "merge_operations_key_idx" ON "merge_operations" USING btree ("key");
  CREATE INDEX "merge_operations_tree_id_idx" ON "merge_operations" USING btree ("tree_id");
  CREATE INDEX "merge_operations_primary_handle_idx" ON "merge_operations" USING btree ("primary_handle");
  CREATE INDEX "merge_operations_duplicate_handle_idx" ON "merge_operations" USING btree ("duplicate_handle");
  CREATE INDEX "merge_operations_updated_at_idx" ON "merge_operations" USING btree ("updated_at");
  CREATE INDEX "merge_operations_created_at_idx" ON "merge_operations" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_merge_operations_fk" FOREIGN KEY ("merge_operations_id") REFERENCES "public"."merge_operations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_merge_operations_id_idx" ON "payload_locked_documents_rels" USING btree ("merge_operations_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_merge_operations_fk";
  DROP TABLE "merge_operations";

  DROP INDEX "payload_locked_documents_rels_merge_operations_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "merge_operations_id";
  DROP TYPE "public"."enum_merge_operations_state";`);
}
