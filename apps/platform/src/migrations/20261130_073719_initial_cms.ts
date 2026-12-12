import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_role" AS ENUM('superadmin', 'operator');
  CREATE TYPE "public"."enum_users_account_status" AS ENUM('active', 'suspended');
  CREATE TYPE "public"."enum_media_visibility" AS ENUM('private', 'public');
  CREATE TYPE "public"."enum_pages_page_type" AS ENUM('home', 'about', 'features', 'pricing', 'contact');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_page_type" AS ENUM('home', 'about', 'features', 'pricing', 'contact');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_blog_posts_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__blog_posts_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_legal_documents_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__legal_documents_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_subscriptions_billing_period" AS ENUM('monthly', 'annual');
  CREATE TYPE "public"."enum_subscriptions_status" AS ENUM('trialing', 'active', 'canceling', 'canceled');
  CREATE TYPE "public"."enum_subscriptions_admin_overrides_status" AS ENUM('trialing', 'active', 'canceling', 'canceled');
  CREATE TYPE "public"."enum_subscription_requests_action" AS ENUM('change-plan', 'cancel');
  CREATE TYPE "public"."enum_subscription_requests_billing_period" AS ENUM('monthly', 'annual');
  CREATE TYPE "public"."enum_subscription_requests_status" AS ENUM('pending', 'processed', 'declined');
  CREATE TYPE "public"."enum_family_trees_status" AS ENUM('active', 'archived', 'suspended');
  CREATE TYPE "public"."enum_leads_status" AS ENUM('new', 'open', 'qualified', 'active', 'waiting', 'resolved', 'closed');
  CREATE TYPE "public"."enum_contacts_status" AS ENUM('new', 'open', 'qualified', 'active', 'waiting', 'resolved', 'closed');
  CREATE TYPE "public"."enum_enquiries_status" AS ENUM('new', 'open', 'qualified', 'active', 'waiting', 'resolved', 'closed');
  CREATE TYPE "public"."enum_support_records_status" AS ENUM('new', 'open', 'qualified', 'active', 'waiting', 'resolved', 'closed');
  CREATE TYPE "public"."enum_feedback_status" AS ENUM('new', 'open', 'qualified', 'active', 'waiting', 'resolved', 'closed');
  CREATE TYPE "public"."enum_subscribers_status" AS ENUM('new', 'open', 'qualified', 'active', 'waiting', 'resolved', 'closed');
  CREATE TYPE "public"."enum_product_access_status" AS ENUM('active', 'suspended');
  CREATE TYPE "public"."enum_revision_operations_state" AS ENUM('dispatching', 'processing', 'complete', 'uncertain', 'failed');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'gedcom-import-notification');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'gedcom-import-notification');
  CREATE TYPE "public"."enum_site_settings_banner_kind" AS ENUM('announcement', 'maintenance');
  CREATE TABLE "users_sessions" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "created_at" timestamp(3) with time zone,
    "expires_at" timestamp(3) with time zone NOT NULL
  );

  CREATE TABLE "users" (
    "id" serial PRIMARY KEY NOT NULL,
    "role" "enum_users_role" DEFAULT 'operator' NOT NULL,
    "display_name" varchar,
    "account_status" "enum_users_account_status" DEFAULT 'active',
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "email" varchar NOT NULL,
    "reset_password_token" varchar,
    "reset_password_expiration" timestamp(3) with time zone,
    "salt" varchar,
    "hash" varchar,
    "reset_password_requested_at" timestamp(3) with time zone,
    "login_attempts" numeric DEFAULT 0,
    "lock_until" timestamp(3) with time zone
  );

  CREATE TABLE "media" (
    "id" serial PRIMARY KEY NOT NULL,
    "alt" varchar NOT NULL,
    "visibility" "enum_media_visibility" DEFAULT 'private' NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "url" varchar,
    "thumbnail_u_r_l" varchar,
    "filename" varchar,
    "mime_type" varchar,
    "filesize" numeric,
    "width" numeric,
    "height" numeric,
    "focal_x" numeric,
    "focal_y" numeric
  );

  CREATE TABLE "feature_flags" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" varchar NOT NULL,
    "enabled" boolean DEFAULT false NOT NULL,
    "description" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "admin_activities" (
    "id" serial PRIMARY KEY NOT NULL,
    "action" varchar NOT NULL,
    "target_type" varchar NOT NULL,
    "target_id" varchar,
    "metadata" jsonb,
    "actor_id" integer,
    "actor_user_id" varchar,
    "tree_id" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "pages" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar,
    "page_type" "enum_pages_page_type",
    "hero_heading" varchar,
    "hero_body" varchar,
    "hero_image_id" integer,
    "content" jsonb,
    "seo_title" varchar,
    "seo_description" varchar,
    "seo_social_image_id" integer,
    "seo_canonical_url" varchar,
    "seo_no_index" boolean DEFAULT false,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "_status" "enum_pages_status" DEFAULT 'draft'
  );

  CREATE TABLE "_pages_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_title" varchar,
    "version_page_type" "enum__pages_v_version_page_type",
    "version_hero_heading" varchar,
    "version_hero_body" varchar,
    "version_hero_image_id" integer,
    "version_content" jsonb,
    "version_seo_title" varchar,
    "version_seo_description" varchar,
    "version_seo_social_image_id" integer,
    "version_seo_canonical_url" varchar,
    "version_seo_no_index" boolean DEFAULT false,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "version__status" "enum__pages_v_version_status" DEFAULT 'draft',
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "latest" boolean
  );

  CREATE TABLE "faqs" (
    "id" serial PRIMARY KEY NOT NULL,
    "question" varchar NOT NULL,
    "answer" jsonb NOT NULL,
    "category" varchar,
    "order" numeric DEFAULT 0,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "blog_posts" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar,
    "slug" varchar,
    "excerpt" varchar,
    "featured_image_id" integer,
    "body" jsonb,
    "published_at" timestamp(3) with time zone,
    "seo_title" varchar,
    "seo_description" varchar,
    "seo_social_image_id" integer,
    "seo_canonical_url" varchar,
    "seo_no_index" boolean DEFAULT false,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "_status" "enum_blog_posts_status" DEFAULT 'draft'
  );

  CREATE TABLE "_blog_posts_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_title" varchar,
    "version_slug" varchar,
    "version_excerpt" varchar,
    "version_featured_image_id" integer,
    "version_body" jsonb,
    "version_published_at" timestamp(3) with time zone,
    "version_seo_title" varchar,
    "version_seo_description" varchar,
    "version_seo_social_image_id" integer,
    "version_seo_canonical_url" varchar,
    "version_seo_no_index" boolean DEFAULT false,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "version__status" "enum__blog_posts_v_version_status" DEFAULT 'draft',
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "latest" boolean
  );

  CREATE TABLE "legal_documents" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar,
    "slug" varchar,
    "effective_date" timestamp(3) with time zone,
    "body" jsonb,
    "seo_title" varchar,
    "seo_description" varchar,
    "seo_social_image_id" integer,
    "seo_canonical_url" varchar,
    "seo_no_index" boolean DEFAULT false,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "_status" "enum_legal_documents_status" DEFAULT 'draft'
  );

  CREATE TABLE "_legal_documents_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_title" varchar,
    "version_slug" varchar,
    "version_effective_date" timestamp(3) with time zone,
    "version_body" jsonb,
    "version_seo_title" varchar,
    "version_seo_description" varchar,
    "version_seo_social_image_id" integer,
    "version_seo_canonical_url" varchar,
    "version_seo_no_index" boolean DEFAULT false,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "version__status" "enum__legal_documents_v_version_status" DEFAULT 'draft',
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "latest" boolean
  );

  CREATE TABLE "email_templates" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" varchar NOT NULL,
    "subject" varchar NOT NULL,
    "html" varchar NOT NULL,
    "text" varchar,
    "description" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "plans_features" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "feature" varchar
  );

  CREATE TABLE "plans" (
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "slug" varchar NOT NULL,
    "monthly_price" numeric NOT NULL,
    "annual_price" numeric NOT NULL,
    "currency" varchar DEFAULT 'INR',
    "tree_limit" numeric NOT NULL,
    "collaborator_limit" numeric NOT NULL,
    "storage_mb" numeric,
    "trial_days" numeric DEFAULT 0,
    "recommended" boolean,
    "display_order" numeric,
    "active" boolean DEFAULT true,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "subscriptions" (
    "id" serial PRIMARY KEY NOT NULL,
    "product_user_id" varchar NOT NULL,
    "user_id" integer,
    "plan_id" integer NOT NULL,
    "billing_period" "enum_subscriptions_billing_period" NOT NULL,
    "status" "enum_subscriptions_status" DEFAULT 'active',
    "provider" varchar,
    "provider_subscription_id" varchar,
    "admin_overrides_status" "enum_subscriptions_admin_overrides_status",
    "admin_overrides_tree_limit" numeric,
    "admin_overrides_collaborator_limit" numeric,
    "admin_overrides_media_bytes_limit" numeric,
    "admin_overrides_reason" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "subscription_requests" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" varchar NOT NULL,
    "pending_user_id" varchar,
    "action" "enum_subscription_requests_action" NOT NULL,
    "requested_plan_id" integer,
    "billing_period" "enum_subscription_requests_billing_period",
    "status" "enum_subscription_requests_status" DEFAULT 'pending' NOT NULL,
    "internal_notes" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "family_trees" (
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "slug" varchar NOT NULL,
    "gramps_tree_id" varchar NOT NULL,
    "gramps_sync_token" varchar,
    "gramps_service_credentials" varchar,
    "organization_id" varchar NOT NULL,
    "owner_user_id" varchar NOT NULL,
    "status" "enum_family_trees_status" DEFAULT 'active',
    "limit_overrides_trees" numeric,
    "limit_overrides_collaborators" numeric,
    "limit_overrides_media_bytes" numeric,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "leads_tags" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "tag" varchar NOT NULL
  );

  CREATE TABLE "leads" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "email" varchar,
    "status" "enum_leads_status" DEFAULT 'new',
    "source" varchar,
    "internal_notes" varchar,
    "follow_up_at" timestamp(3) with time zone,
    "assigned_admin_id" integer,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "contacts_tags" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "tag" varchar NOT NULL
  );

  CREATE TABLE "contacts" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "email" varchar,
    "status" "enum_contacts_status" DEFAULT 'new',
    "source" varchar,
    "internal_notes" varchar,
    "follow_up_at" timestamp(3) with time zone,
    "assigned_admin_id" integer,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "enquiries_tags" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "tag" varchar NOT NULL
  );

  CREATE TABLE "enquiries" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "email" varchar,
    "contact_name" varchar,
    "message" varchar,
    "status" "enum_enquiries_status" DEFAULT 'new',
    "source" varchar,
    "internal_notes" varchar,
    "follow_up_at" timestamp(3) with time zone,
    "assigned_admin_id" integer,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "support_records_tags" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "tag" varchar NOT NULL
  );

  CREATE TABLE "support_records" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "email" varchar,
    "status" "enum_support_records_status" DEFAULT 'new',
    "source" varchar,
    "internal_notes" varchar,
    "follow_up_at" timestamp(3) with time zone,
    "assigned_admin_id" integer,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "feedback_tags" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "tag" varchar NOT NULL
  );

  CREATE TABLE "feedback" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "email" varchar,
    "status" "enum_feedback_status" DEFAULT 'new',
    "source" varchar,
    "internal_notes" varchar,
    "follow_up_at" timestamp(3) with time zone,
    "assigned_admin_id" integer,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "subscribers_tags" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "tag" varchar NOT NULL
  );

  CREATE TABLE "subscribers" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "email" varchar,
    "status" "enum_subscribers_status" DEFAULT 'new',
    "source" varchar,
    "internal_notes" varchar,
    "follow_up_at" timestamp(3) with time zone,
    "assigned_admin_id" integer,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "notification_preferences" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" varchar NOT NULL,
    "product_updates" boolean DEFAULT true,
    "subscription_updates" boolean DEFAULT true,
    "import_completion" boolean DEFAULT true,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "product_access" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" varchar NOT NULL,
    "status" "enum_product_access_status" DEFAULT 'active' NOT NULL,
    "reason" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "revision_operations" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" varchar NOT NULL,
    "tree_id" varchar NOT NULL,
    "actor_user_id" varchar NOT NULL,
    "transaction_id" numeric NOT NULL,
    "state" "enum_revision_operations_state" NOT NULL,
    "task_reference" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload_kv" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" varchar NOT NULL,
    "data" jsonb NOT NULL
  );

  CREATE TABLE "payload_jobs_log" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "executed_at" timestamp(3) with time zone NOT NULL,
    "completed_at" timestamp(3) with time zone NOT NULL,
    "task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
    "task_i_d" varchar NOT NULL,
    "input" jsonb,
    "output" jsonb,
    "state" "enum_payload_jobs_log_state" NOT NULL,
    "error" jsonb
  );

  CREATE TABLE "payload_jobs" (
    "id" serial PRIMARY KEY NOT NULL,
    "input" jsonb,
    "completed_at" timestamp(3) with time zone,
    "total_tried" numeric DEFAULT 0,
    "has_error" boolean DEFAULT false,
    "error" jsonb,
    "task_slug" "enum_payload_jobs_task_slug",
    "queue" varchar DEFAULT 'default',
    "wait_until" timestamp(3) with time zone,
    "processing" boolean DEFAULT false,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload_locked_documents" (
    "id" serial PRIMARY KEY NOT NULL,
    "global_slug" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload_locked_documents_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "users_id" integer,
    "media_id" integer,
    "feature_flags_id" integer,
    "admin_activities_id" integer,
    "pages_id" integer,
    "faqs_id" integer,
    "blog_posts_id" integer,
    "legal_documents_id" integer,
    "email_templates_id" integer,
    "plans_id" integer,
    "subscriptions_id" integer,
    "subscription_requests_id" integer,
    "family_trees_id" integer,
    "leads_id" integer,
    "contacts_id" integer,
    "enquiries_id" integer,
    "support_records_id" integer,
    "feedback_id" integer,
    "subscribers_id" integer,
    "notification_preferences_id" integer,
    "product_access_id" integer,
    "revision_operations_id" integer
  );

  CREATE TABLE "payload_preferences" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" varchar,
    "value" jsonb,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload_preferences_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "users_id" integer
  );

  CREATE TABLE "payload_migrations" (
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar,
    "batch" numeric,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "brand_settings_social_links" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "platform" varchar NOT NULL,
    "url" varchar NOT NULL
  );

  CREATE TABLE "brand_settings" (
    "id" serial PRIMARY KEY NOT NULL,
    "company_name" varchar DEFAULT 'Genealogy Platform' NOT NULL,
    "assets_logo_id" integer,
    "assets_dark_logo_id" integer,
    "assets_favicon_id" integer,
    "assets_app_icon_id" integer,
    "colours_primary" varchar DEFAULT '#1f6a57',
    "colours_secondary" varchar DEFAULT '#182126',
    "colours_accent" varchar DEFAULT '#d97706',
    "contact_support_email" varchar,
    "contact_business_email" varchar,
    "contact_phone" varchar,
    "address_line1" varchar,
    "address_line2" varchar,
    "address_city" varchar,
    "address_region" varchar,
    "address_postal_code" varchar,
    "address_country" varchar,
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  CREATE TABLE "navigation_header_links" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "label" varchar NOT NULL,
    "href" varchar NOT NULL
  );

  CREATE TABLE "navigation_footer_columns_links" (
    "_order" integer NOT NULL,
    "_parent_id" varchar NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "label" varchar NOT NULL,
    "href" varchar NOT NULL
  );

  CREATE TABLE "navigation_footer_columns" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "heading" varchar NOT NULL
  );

  CREATE TABLE "navigation" (
    "id" serial PRIMARY KEY NOT NULL,
    "header_cta_label" varchar DEFAULT 'Start your tree',
    "header_cta_href" varchar DEFAULT '/register',
    "copyright" varchar DEFAULT '© Genealogy Platform',
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  CREATE TABLE "site_settings" (
    "id" serial PRIMARY KEY NOT NULL,
    "allow_registration" boolean DEFAULT true,
    "default_seo_title" varchar,
    "default_seo_description" varchar,
    "analytics_id" varchar,
    "banner_enabled" boolean DEFAULT false,
    "banner_kind" "enum_site_settings_banner_kind" DEFAULT 'announcement',
    "banner_message" varchar,
    "banner_link_label" varchar,
    "banner_link_url" varchar,
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin_activities" ADD CONSTRAINT "admin_activities_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_seo_social_image_id_media_id_fk" FOREIGN KEY ("seo_social_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_image_id_media_id_fk" FOREIGN KEY ("version_hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_seo_social_image_id_media_id_fk" FOREIGN KEY ("version_seo_social_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_featured_image_id_media_id_fk" FOREIGN KEY ("featured_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_seo_social_image_id_media_id_fk" FOREIGN KEY ("seo_social_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_blog_posts_v" ADD CONSTRAINT "_blog_posts_v_parent_id_blog_posts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."blog_posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_blog_posts_v" ADD CONSTRAINT "_blog_posts_v_version_featured_image_id_media_id_fk" FOREIGN KEY ("version_featured_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_blog_posts_v" ADD CONSTRAINT "_blog_posts_v_version_seo_social_image_id_media_id_fk" FOREIGN KEY ("version_seo_social_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_seo_social_image_id_media_id_fk" FOREIGN KEY ("seo_social_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_legal_documents_v" ADD CONSTRAINT "_legal_documents_v_parent_id_legal_documents_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_legal_documents_v" ADD CONSTRAINT "_legal_documents_v_version_seo_social_image_id_media_id_fk" FOREIGN KEY ("version_seo_social_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "plans_features" ADD CONSTRAINT "plans_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscription_requests" ADD CONSTRAINT "subscription_requests_requested_plan_id_plans_id_fk" FOREIGN KEY ("requested_plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leads_tags" ADD CONSTRAINT "leads_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_admin_id_users_id_fk" FOREIGN KEY ("assigned_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contacts_tags" ADD CONSTRAINT "contacts_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "contacts" ADD CONSTRAINT "contacts_assigned_admin_id_users_id_fk" FOREIGN KEY ("assigned_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "enquiries_tags" ADD CONSTRAINT "enquiries_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."enquiries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_assigned_admin_id_users_id_fk" FOREIGN KEY ("assigned_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "support_records_tags" ADD CONSTRAINT "support_records_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_records"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_records" ADD CONSTRAINT "support_records_assigned_admin_id_users_id_fk" FOREIGN KEY ("assigned_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "feedback_tags" ADD CONSTRAINT "feedback_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feedback"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feedback" ADD CONSTRAINT "feedback_assigned_admin_id_users_id_fk" FOREIGN KEY ("assigned_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscribers_tags" ADD CONSTRAINT "subscribers_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "subscribers" ADD CONSTRAINT "subscribers_assigned_admin_id_users_id_fk" FOREIGN KEY ("assigned_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feature_flags_fk" FOREIGN KEY ("feature_flags_id") REFERENCES "public"."feature_flags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_admin_activities_fk" FOREIGN KEY ("admin_activities_id") REFERENCES "public"."admin_activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_blog_posts_fk" FOREIGN KEY ("blog_posts_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_legal_documents_fk" FOREIGN KEY ("legal_documents_id") REFERENCES "public"."legal_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_email_templates_fk" FOREIGN KEY ("email_templates_id") REFERENCES "public"."email_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_plans_fk" FOREIGN KEY ("plans_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscriptions_fk" FOREIGN KEY ("subscriptions_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscription_requests_fk" FOREIGN KEY ("subscription_requests_id") REFERENCES "public"."subscription_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_family_trees_fk" FOREIGN KEY ("family_trees_id") REFERENCES "public"."family_trees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leads_fk" FOREIGN KEY ("leads_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contacts_fk" FOREIGN KEY ("contacts_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_enquiries_fk" FOREIGN KEY ("enquiries_id") REFERENCES "public"."enquiries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_support_records_fk" FOREIGN KEY ("support_records_id") REFERENCES "public"."support_records"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feedback_fk" FOREIGN KEY ("feedback_id") REFERENCES "public"."feedback"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscribers_fk" FOREIGN KEY ("subscribers_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notification_preferences_fk" FOREIGN KEY ("notification_preferences_id") REFERENCES "public"."notification_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_access_fk" FOREIGN KEY ("product_access_id") REFERENCES "public"."product_access"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_revision_operations_fk" FOREIGN KEY ("revision_operations_id") REFERENCES "public"."revision_operations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brand_settings_social_links" ADD CONSTRAINT "brand_settings_social_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brand_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brand_settings" ADD CONSTRAINT "brand_settings_assets_logo_id_media_id_fk" FOREIGN KEY ("assets_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brand_settings" ADD CONSTRAINT "brand_settings_assets_dark_logo_id_media_id_fk" FOREIGN KEY ("assets_dark_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brand_settings" ADD CONSTRAINT "brand_settings_assets_favicon_id_media_id_fk" FOREIGN KEY ("assets_favicon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brand_settings" ADD CONSTRAINT "brand_settings_assets_app_icon_id_media_id_fk" FOREIGN KEY ("assets_app_icon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_header_links" ADD CONSTRAINT "navigation_header_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "navigation_footer_columns_links" ADD CONSTRAINT "navigation_footer_columns_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation_footer_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "navigation_footer_columns" ADD CONSTRAINT "navigation_footer_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE UNIQUE INDEX "feature_flags_key_idx" ON "feature_flags" USING btree ("key");
  CREATE INDEX "feature_flags_updated_at_idx" ON "feature_flags" USING btree ("updated_at");
  CREATE INDEX "feature_flags_created_at_idx" ON "feature_flags" USING btree ("created_at");
  CREATE INDEX "admin_activities_actor_idx" ON "admin_activities" USING btree ("actor_id");
  CREATE INDEX "admin_activities_actor_user_id_idx" ON "admin_activities" USING btree ("actor_user_id");
  CREATE INDEX "admin_activities_tree_id_idx" ON "admin_activities" USING btree ("tree_id");
  CREATE INDEX "admin_activities_updated_at_idx" ON "admin_activities" USING btree ("updated_at");
  CREATE INDEX "admin_activities_created_at_idx" ON "admin_activities" USING btree ("created_at");
  CREATE UNIQUE INDEX "pages_page_type_idx" ON "pages" USING btree ("page_type");
  CREATE INDEX "pages_hero_image_idx" ON "pages" USING btree ("hero_image_id");
  CREATE INDEX "pages_seo_seo_social_image_idx" ON "pages" USING btree ("seo_social_image_id");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_page_type_idx" ON "_pages_v" USING btree ("version_page_type");
  CREATE INDEX "_pages_v_version_version_hero_image_idx" ON "_pages_v" USING btree ("version_hero_image_id");
  CREATE INDEX "_pages_v_version_seo_version_seo_social_image_idx" ON "_pages_v" USING btree ("version_seo_social_image_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "faqs_updated_at_idx" ON "faqs" USING btree ("updated_at");
  CREATE INDEX "faqs_created_at_idx" ON "faqs" USING btree ("created_at");
  CREATE UNIQUE INDEX "blog_posts_slug_idx" ON "blog_posts" USING btree ("slug");
  CREATE INDEX "blog_posts_featured_image_idx" ON "blog_posts" USING btree ("featured_image_id");
  CREATE INDEX "blog_posts_seo_seo_social_image_idx" ON "blog_posts" USING btree ("seo_social_image_id");
  CREATE INDEX "blog_posts_updated_at_idx" ON "blog_posts" USING btree ("updated_at");
  CREATE INDEX "blog_posts_created_at_idx" ON "blog_posts" USING btree ("created_at");
  CREATE INDEX "blog_posts__status_idx" ON "blog_posts" USING btree ("_status");
  CREATE INDEX "_blog_posts_v_parent_idx" ON "_blog_posts_v" USING btree ("parent_id");
  CREATE INDEX "_blog_posts_v_version_version_slug_idx" ON "_blog_posts_v" USING btree ("version_slug");
  CREATE INDEX "_blog_posts_v_version_version_featured_image_idx" ON "_blog_posts_v" USING btree ("version_featured_image_id");
  CREATE INDEX "_blog_posts_v_version_seo_version_seo_social_image_idx" ON "_blog_posts_v" USING btree ("version_seo_social_image_id");
  CREATE INDEX "_blog_posts_v_version_version_updated_at_idx" ON "_blog_posts_v" USING btree ("version_updated_at");
  CREATE INDEX "_blog_posts_v_version_version_created_at_idx" ON "_blog_posts_v" USING btree ("version_created_at");
  CREATE INDEX "_blog_posts_v_version_version__status_idx" ON "_blog_posts_v" USING btree ("version__status");
  CREATE INDEX "_blog_posts_v_created_at_idx" ON "_blog_posts_v" USING btree ("created_at");
  CREATE INDEX "_blog_posts_v_updated_at_idx" ON "_blog_posts_v" USING btree ("updated_at");
  CREATE INDEX "_blog_posts_v_latest_idx" ON "_blog_posts_v" USING btree ("latest");
  CREATE UNIQUE INDEX "legal_documents_slug_idx" ON "legal_documents" USING btree ("slug");
  CREATE INDEX "legal_documents_seo_seo_social_image_idx" ON "legal_documents" USING btree ("seo_social_image_id");
  CREATE INDEX "legal_documents_updated_at_idx" ON "legal_documents" USING btree ("updated_at");
  CREATE INDEX "legal_documents_created_at_idx" ON "legal_documents" USING btree ("created_at");
  CREATE INDEX "legal_documents__status_idx" ON "legal_documents" USING btree ("_status");
  CREATE INDEX "_legal_documents_v_parent_idx" ON "_legal_documents_v" USING btree ("parent_id");
  CREATE INDEX "_legal_documents_v_version_version_slug_idx" ON "_legal_documents_v" USING btree ("version_slug");
  CREATE INDEX "_legal_documents_v_version_seo_version_seo_social_image_idx" ON "_legal_documents_v" USING btree ("version_seo_social_image_id");
  CREATE INDEX "_legal_documents_v_version_version_updated_at_idx" ON "_legal_documents_v" USING btree ("version_updated_at");
  CREATE INDEX "_legal_documents_v_version_version_created_at_idx" ON "_legal_documents_v" USING btree ("version_created_at");
  CREATE INDEX "_legal_documents_v_version_version__status_idx" ON "_legal_documents_v" USING btree ("version__status");
  CREATE INDEX "_legal_documents_v_created_at_idx" ON "_legal_documents_v" USING btree ("created_at");
  CREATE INDEX "_legal_documents_v_updated_at_idx" ON "_legal_documents_v" USING btree ("updated_at");
  CREATE INDEX "_legal_documents_v_latest_idx" ON "_legal_documents_v" USING btree ("latest");
  CREATE UNIQUE INDEX "email_templates_key_idx" ON "email_templates" USING btree ("key");
  CREATE INDEX "email_templates_updated_at_idx" ON "email_templates" USING btree ("updated_at");
  CREATE INDEX "email_templates_created_at_idx" ON "email_templates" USING btree ("created_at");
  CREATE INDEX "plans_features_order_idx" ON "plans_features" USING btree ("_order");
  CREATE INDEX "plans_features_parent_id_idx" ON "plans_features" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "plans_slug_idx" ON "plans" USING btree ("slug");
  CREATE INDEX "plans_updated_at_idx" ON "plans" USING btree ("updated_at");
  CREATE INDEX "plans_created_at_idx" ON "plans" USING btree ("created_at");
  CREATE INDEX "subscriptions_product_user_id_idx" ON "subscriptions" USING btree ("product_user_id");
  CREATE INDEX "subscriptions_user_idx" ON "subscriptions" USING btree ("user_id");
  CREATE INDEX "subscriptions_plan_idx" ON "subscriptions" USING btree ("plan_id");
  CREATE INDEX "subscriptions_updated_at_idx" ON "subscriptions" USING btree ("updated_at");
  CREATE INDEX "subscriptions_created_at_idx" ON "subscriptions" USING btree ("created_at");
  CREATE INDEX "subscription_requests_user_id_idx" ON "subscription_requests" USING btree ("user_id");
  CREATE UNIQUE INDEX "subscription_requests_pending_user_id_idx" ON "subscription_requests" USING btree ("pending_user_id");
  CREATE INDEX "subscription_requests_requested_plan_idx" ON "subscription_requests" USING btree ("requested_plan_id");
  CREATE INDEX "subscription_requests_updated_at_idx" ON "subscription_requests" USING btree ("updated_at");
  CREATE INDEX "subscription_requests_created_at_idx" ON "subscription_requests" USING btree ("created_at");
  CREATE UNIQUE INDEX "family_trees_slug_idx" ON "family_trees" USING btree ("slug");
  CREATE UNIQUE INDEX "family_trees_gramps_tree_id_idx" ON "family_trees" USING btree ("gramps_tree_id");
  CREATE UNIQUE INDEX "family_trees_organization_id_idx" ON "family_trees" USING btree ("organization_id");
  CREATE INDEX "family_trees_updated_at_idx" ON "family_trees" USING btree ("updated_at");
  CREATE INDEX "family_trees_created_at_idx" ON "family_trees" USING btree ("created_at");
  CREATE INDEX "leads_tags_order_idx" ON "leads_tags" USING btree ("_order");
  CREATE INDEX "leads_tags_parent_id_idx" ON "leads_tags" USING btree ("_parent_id");
  CREATE INDEX "leads_assigned_admin_idx" ON "leads" USING btree ("assigned_admin_id");
  CREATE INDEX "leads_updated_at_idx" ON "leads" USING btree ("updated_at");
  CREATE INDEX "leads_created_at_idx" ON "leads" USING btree ("created_at");
  CREATE INDEX "contacts_tags_order_idx" ON "contacts_tags" USING btree ("_order");
  CREATE INDEX "contacts_tags_parent_id_idx" ON "contacts_tags" USING btree ("_parent_id");
  CREATE INDEX "contacts_assigned_admin_idx" ON "contacts" USING btree ("assigned_admin_id");
  CREATE INDEX "contacts_updated_at_idx" ON "contacts" USING btree ("updated_at");
  CREATE INDEX "contacts_created_at_idx" ON "contacts" USING btree ("created_at");
  CREATE INDEX "enquiries_tags_order_idx" ON "enquiries_tags" USING btree ("_order");
  CREATE INDEX "enquiries_tags_parent_id_idx" ON "enquiries_tags" USING btree ("_parent_id");
  CREATE INDEX "enquiries_assigned_admin_idx" ON "enquiries" USING btree ("assigned_admin_id");
  CREATE INDEX "enquiries_updated_at_idx" ON "enquiries" USING btree ("updated_at");
  CREATE INDEX "enquiries_created_at_idx" ON "enquiries" USING btree ("created_at");
  CREATE INDEX "support_records_tags_order_idx" ON "support_records_tags" USING btree ("_order");
  CREATE INDEX "support_records_tags_parent_id_idx" ON "support_records_tags" USING btree ("_parent_id");
  CREATE INDEX "support_records_assigned_admin_idx" ON "support_records" USING btree ("assigned_admin_id");
  CREATE INDEX "support_records_updated_at_idx" ON "support_records" USING btree ("updated_at");
  CREATE INDEX "support_records_created_at_idx" ON "support_records" USING btree ("created_at");
  CREATE INDEX "feedback_tags_order_idx" ON "feedback_tags" USING btree ("_order");
  CREATE INDEX "feedback_tags_parent_id_idx" ON "feedback_tags" USING btree ("_parent_id");
  CREATE INDEX "feedback_assigned_admin_idx" ON "feedback" USING btree ("assigned_admin_id");
  CREATE INDEX "feedback_updated_at_idx" ON "feedback" USING btree ("updated_at");
  CREATE INDEX "feedback_created_at_idx" ON "feedback" USING btree ("created_at");
  CREATE INDEX "subscribers_tags_order_idx" ON "subscribers_tags" USING btree ("_order");
  CREATE INDEX "subscribers_tags_parent_id_idx" ON "subscribers_tags" USING btree ("_parent_id");
  CREATE INDEX "subscribers_assigned_admin_idx" ON "subscribers" USING btree ("assigned_admin_id");
  CREATE INDEX "subscribers_updated_at_idx" ON "subscribers" USING btree ("updated_at");
  CREATE INDEX "subscribers_created_at_idx" ON "subscribers" USING btree ("created_at");
  CREATE UNIQUE INDEX "notification_preferences_user_id_idx" ON "notification_preferences" USING btree ("user_id");
  CREATE INDEX "notification_preferences_updated_at_idx" ON "notification_preferences" USING btree ("updated_at");
  CREATE INDEX "notification_preferences_created_at_idx" ON "notification_preferences" USING btree ("created_at");
  CREATE UNIQUE INDEX "product_access_user_id_idx" ON "product_access" USING btree ("user_id");
  CREATE INDEX "product_access_updated_at_idx" ON "product_access" USING btree ("updated_at");
  CREATE INDEX "product_access_created_at_idx" ON "product_access" USING btree ("created_at");
  CREATE UNIQUE INDEX "revision_operations_key_idx" ON "revision_operations" USING btree ("key");
  CREATE INDEX "revision_operations_tree_id_idx" ON "revision_operations" USING btree ("tree_id");
  CREATE INDEX "revision_operations_actor_user_id_idx" ON "revision_operations" USING btree ("actor_user_id");
  CREATE INDEX "revision_operations_updated_at_idx" ON "revision_operations" USING btree ("updated_at");
  CREATE INDEX "revision_operations_created_at_idx" ON "revision_operations" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_feature_flags_id_idx" ON "payload_locked_documents_rels" USING btree ("feature_flags_id");
  CREATE INDEX "payload_locked_documents_rels_admin_activities_id_idx" ON "payload_locked_documents_rels" USING btree ("admin_activities_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_faqs_id_idx" ON "payload_locked_documents_rels" USING btree ("faqs_id");
  CREATE INDEX "payload_locked_documents_rels_blog_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("blog_posts_id");
  CREATE INDEX "payload_locked_documents_rels_legal_documents_id_idx" ON "payload_locked_documents_rels" USING btree ("legal_documents_id");
  CREATE INDEX "payload_locked_documents_rels_email_templates_id_idx" ON "payload_locked_documents_rels" USING btree ("email_templates_id");
  CREATE INDEX "payload_locked_documents_rels_plans_id_idx" ON "payload_locked_documents_rels" USING btree ("plans_id");
  CREATE INDEX "payload_locked_documents_rels_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("subscriptions_id");
  CREATE INDEX "payload_locked_documents_rels_subscription_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("subscription_requests_id");
  CREATE INDEX "payload_locked_documents_rels_family_trees_id_idx" ON "payload_locked_documents_rels" USING btree ("family_trees_id");
  CREATE INDEX "payload_locked_documents_rels_leads_id_idx" ON "payload_locked_documents_rels" USING btree ("leads_id");
  CREATE INDEX "payload_locked_documents_rels_contacts_id_idx" ON "payload_locked_documents_rels" USING btree ("contacts_id");
  CREATE INDEX "payload_locked_documents_rels_enquiries_id_idx" ON "payload_locked_documents_rels" USING btree ("enquiries_id");
  CREATE INDEX "payload_locked_documents_rels_support_records_id_idx" ON "payload_locked_documents_rels" USING btree ("support_records_id");
  CREATE INDEX "payload_locked_documents_rels_feedback_id_idx" ON "payload_locked_documents_rels" USING btree ("feedback_id");
  CREATE INDEX "payload_locked_documents_rels_subscribers_id_idx" ON "payload_locked_documents_rels" USING btree ("subscribers_id");
  CREATE INDEX "payload_locked_documents_rels_notification_preferences_i_idx" ON "payload_locked_documents_rels" USING btree ("notification_preferences_id");
  CREATE INDEX "payload_locked_documents_rels_product_access_id_idx" ON "payload_locked_documents_rels" USING btree ("product_access_id");
  CREATE INDEX "payload_locked_documents_rels_revision_operations_id_idx" ON "payload_locked_documents_rels" USING btree ("revision_operations_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "brand_settings_social_links_order_idx" ON "brand_settings_social_links" USING btree ("_order");
  CREATE INDEX "brand_settings_social_links_parent_id_idx" ON "brand_settings_social_links" USING btree ("_parent_id");
  CREATE INDEX "brand_settings_assets_assets_logo_idx" ON "brand_settings" USING btree ("assets_logo_id");
  CREATE INDEX "brand_settings_assets_assets_dark_logo_idx" ON "brand_settings" USING btree ("assets_dark_logo_id");
  CREATE INDEX "brand_settings_assets_assets_favicon_idx" ON "brand_settings" USING btree ("assets_favicon_id");
  CREATE INDEX "brand_settings_assets_assets_app_icon_idx" ON "brand_settings" USING btree ("assets_app_icon_id");
  CREATE INDEX "navigation_header_links_order_idx" ON "navigation_header_links" USING btree ("_order");
  CREATE INDEX "navigation_header_links_parent_id_idx" ON "navigation_header_links" USING btree ("_parent_id");
  CREATE INDEX "navigation_footer_columns_links_order_idx" ON "navigation_footer_columns_links" USING btree ("_order");
  CREATE INDEX "navigation_footer_columns_links_parent_id_idx" ON "navigation_footer_columns_links" USING btree ("_parent_id");
  CREATE INDEX "navigation_footer_columns_order_idx" ON "navigation_footer_columns" USING btree ("_order");
  CREATE INDEX "navigation_footer_columns_parent_id_idx" ON "navigation_footer_columns" USING btree ("_parent_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "feature_flags" CASCADE;
  DROP TABLE "admin_activities" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "faqs" CASCADE;
  DROP TABLE "blog_posts" CASCADE;
  DROP TABLE "_blog_posts_v" CASCADE;
  DROP TABLE "legal_documents" CASCADE;
  DROP TABLE "_legal_documents_v" CASCADE;
  DROP TABLE "email_templates" CASCADE;
  DROP TABLE "plans_features" CASCADE;
  DROP TABLE "plans" CASCADE;
  DROP TABLE "subscriptions" CASCADE;
  DROP TABLE "subscription_requests" CASCADE;
  DROP TABLE "family_trees" CASCADE;
  DROP TABLE "leads_tags" CASCADE;
  DROP TABLE "leads" CASCADE;
  DROP TABLE "contacts_tags" CASCADE;
  DROP TABLE "contacts" CASCADE;
  DROP TABLE "enquiries_tags" CASCADE;
  DROP TABLE "enquiries" CASCADE;
  DROP TABLE "support_records_tags" CASCADE;
  DROP TABLE "support_records" CASCADE;
  DROP TABLE "feedback_tags" CASCADE;
  DROP TABLE "feedback" CASCADE;
  DROP TABLE "subscribers_tags" CASCADE;
  DROP TABLE "subscribers" CASCADE;
  DROP TABLE "notification_preferences" CASCADE;
  DROP TABLE "product_access" CASCADE;
  DROP TABLE "revision_operations" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "brand_settings_social_links" CASCADE;
  DROP TABLE "brand_settings" CASCADE;
  DROP TABLE "navigation_header_links" CASCADE;
  DROP TABLE "navigation_footer_columns_links" CASCADE;
  DROP TABLE "navigation_footer_columns" CASCADE;
  DROP TABLE "navigation" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_users_account_status";
  DROP TYPE "public"."enum_media_visibility";
  DROP TYPE "public"."enum_pages_page_type";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__pages_v_version_page_type";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum_blog_posts_status";
  DROP TYPE "public"."enum__blog_posts_v_version_status";
  DROP TYPE "public"."enum_legal_documents_status";
  DROP TYPE "public"."enum__legal_documents_v_version_status";
  DROP TYPE "public"."enum_subscriptions_billing_period";
  DROP TYPE "public"."enum_subscriptions_status";
  DROP TYPE "public"."enum_subscriptions_admin_overrides_status";
  DROP TYPE "public"."enum_subscription_requests_action";
  DROP TYPE "public"."enum_subscription_requests_billing_period";
  DROP TYPE "public"."enum_subscription_requests_status";
  DROP TYPE "public"."enum_family_trees_status";
  DROP TYPE "public"."enum_leads_status";
  DROP TYPE "public"."enum_contacts_status";
  DROP TYPE "public"."enum_enquiries_status";
  DROP TYPE "public"."enum_support_records_status";
  DROP TYPE "public"."enum_feedback_status";
  DROP TYPE "public"."enum_subscribers_status";
  DROP TYPE "public"."enum_product_access_status";
  DROP TYPE "public"."enum_revision_operations_state";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_site_settings_banner_kind";`);
}
