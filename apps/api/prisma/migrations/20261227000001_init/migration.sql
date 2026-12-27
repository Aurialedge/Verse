-- VERSE Core Backend Initial Migration
-- Normalized PostgreSQL 16 + pgvector + citext + pgcrypto

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TYPE "CreationMode" AS ENUM ('CREATOR', 'AI_ASSISTANCE', 'LIMITED_AI');
CREATE TYPE "ReadingDirection" AS ENUM ('RTL', 'LTR');
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ON_HIATUS', 'COMPLETED', 'ARCHIVED');
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'REVOKED', 'EXPIRED');
CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCEL_REQUESTED', 'CANCELLED');

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "email" CITEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "email_verified" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_email_key" UNIQUE ("email")
);

CREATE TABLE "user_profiles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "display_name" TEXT NOT NULL,
  "handle" TEXT NOT NULL,
  "bio" TEXT NOT NULL DEFAULT '',
  "avatar_asset_key" TEXT,
  "avatar_color" TEXT NOT NULL DEFAULT '#C63A2A',
  "primary_craft" TEXT NOT NULL DEFAULT 'SOLO_CREATOR',
  "preferred_theme" TEXT NOT NULL DEFAULT 'dark',
  "default_creation_mode" "CreationMode" NOT NULL DEFAULT 'LIMITED_AI',
  "onboarding_completed" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_profiles_user_id_key" UNIQUE ("user_id"),
  CONSTRAINT "user_profiles_handle_key" UNIQUE ("handle"),
  CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE TABLE "sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "refresh_token_hash" TEXT NOT NULL,
  "user_agent" TEXT,
  "ip_address" TEXT,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "revoked_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sessions_refresh_token_hash_key" UNIQUE ("refresh_token_hash"),
  CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE INDEX "sessions_user_id_revoked_at_idx" ON "sessions"("user_id", "revoked_at");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

CREATE TABLE "password_reset_tokens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "used_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "password_reset_tokens_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens"("user_id");

CREATE TABLE "roles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "is_system" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "roles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "roles_key_key" UNIQUE ("key")
);

CREATE TABLE "permissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  CONSTRAINT "permissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "permissions_key_key" UNIQUE ("key")
);

CREATE TABLE "role_permissions" (
  "role_id" UUID NOT NULL,
  "permission_id" UUID NOT NULL,
  CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id", "permission_id"),
  CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE,
  CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE
);

CREATE TABLE "manga_projects" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "owner_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "genre" TEXT NOT NULL DEFAULT 'Original',
  "cover_image" TEXT NOT NULL DEFAULT '/images/cover-neon-reverie.jpg',
  "creation_mode" "CreationMode" NOT NULL DEFAULT 'CREATOR',
  "reading_direction" "ReadingDirection" NOT NULL DEFAULT 'RTL',
  "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE',
  "storage_quota_bytes" BIGINT NOT NULL DEFAULT 1073741824,
  "storage_used_bytes" BIGINT NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "manga_projects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "manga_projects_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id")
);
CREATE INDEX "manga_projects_owner_id_deleted_at_idx" ON "manga_projects"("owner_id", "deleted_at");
CREATE INDEX "manga_projects_updated_at_idx" ON "manga_projects"("updated_at" DESC);

CREATE TABLE "project_members" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "role_id" UUID NOT NULL,
  "invited_by" UUID,
  "joined_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "removed_at" TIMESTAMPTZ,
  CONSTRAINT "project_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_members_project_id_user_id_key" UNIQUE ("project_id", "user_id"),
  CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "project_members_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id")
);
CREATE INDEX "project_members_user_id_removed_at_idx" ON "project_members"("user_id", "removed_at");
CREATE INDEX "project_members_project_id_removed_at_idx" ON "project_members"("project_id", "removed_at");

CREATE TABLE "project_invitations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "invitee_email" CITEXT NOT NULL,
  "role_id" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "invited_by_id" UUID NOT NULL,
  "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMPTZ NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "responded_at" TIMESTAMPTZ,
  CONSTRAINT "project_invitations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_invitations_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "project_invitations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "project_invitations_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id"),
  CONSTRAINT "project_invitations_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id")
);
CREATE INDEX "project_invitations_project_id_status_idx" ON "project_invitations"("project_id", "status");
CREATE INDEX "project_invitations_invitee_email_status_idx" ON "project_invitations"("invitee_email", "status");

CREATE TABLE "ai_policies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "story_generation" BOOLEAN NOT NULL DEFAULT false,
  "character_generation" BOOLEAN NOT NULL DEFAULT false,
  "dialogue_assistance" BOOLEAN NOT NULL DEFAULT false,
  "plot_analysis" BOOLEAN NOT NULL DEFAULT false,
  "grammar_assistance" BOOLEAN NOT NULL DEFAULT false,
  "character_image_generation" BOOLEAN NOT NULL DEFAULT false,
  "background_generation" BOOLEAN NOT NULL DEFAULT false,
  "panel_generation" BOOLEAN NOT NULL DEFAULT false,
  "continuity_checks" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "updated_by_id" UUID,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_policies_project_id_key" UNIQUE ("project_id"),
  CONSTRAINT "ai_policies_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE
);

CREATE TABLE "worlds" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "setting_summary" TEXT NOT NULL DEFAULT '',
  "historical_background" TEXT NOT NULL DEFAULT '',
  "rules_and_laws" TEXT NOT NULL DEFAULT '',
  "power_systems" TEXT NOT NULL DEFAULT '',
  "version" INTEGER NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "worlds_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "worlds_project_id_key" UNIQUE ("project_id"),
  CONSTRAINT "worlds_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE
);

CREATE TABLE "characters" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "world_id" UUID,
  "name" TEXT NOT NULL,
  "role_type" TEXT NOT NULL DEFAULT 'SUPPORTING',
  "personality" TEXT NOT NULL DEFAULT '',
  "backstory" TEXT NOT NULL DEFAULT '',
  "physical_appearance" TEXT NOT NULL DEFAULT '',
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "characters_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "characters_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "characters_world_id_fkey" FOREIGN KEY ("world_id") REFERENCES "worlds"("id") ON DELETE SET NULL
);
CREATE INDEX "characters_project_id_deleted_at_idx" ON "characters"("project_id", "deleted_at");

CREATE TABLE "locations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "world_id" UUID,
  "name" TEXT NOT NULL,
  "region" TEXT NOT NULL DEFAULT '',
  "atmosphere" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "locations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "locations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "locations_world_id_fkey" FOREIGN KEY ("world_id") REFERENCES "worlds"("id") ON DELETE SET NULL
);
CREATE INDEX "locations_project_id_deleted_at_idx" ON "locations"("project_id", "deleted_at");

CREATE TABLE "story_arcs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "story_arcs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "story_arcs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE
);
CREATE INDEX "story_arcs_project_id_sort_order_idx" ON "story_arcs"("project_id", "sort_order");

CREATE TABLE "chapters" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "arc_id" UUID NOT NULL,
  "chapter_number" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "chapters_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chapters_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "chapters_arc_id_fkey" FOREIGN KEY ("arc_id") REFERENCES "story_arcs"("id") ON DELETE CASCADE
);
CREATE INDEX "chapters_project_id_deleted_at_idx" ON "chapters"("project_id", "deleted_at");
CREATE UNIQUE INDEX "chapters_arc_id_chapter_number_active_idx" ON "chapters"("arc_id", "chapter_number") WHERE "deleted_at" IS NULL;

CREATE TABLE "scenes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "chapter_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "prose_content" TEXT NOT NULL DEFAULT '',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "scenes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "scenes_chapter_id_fkey" FOREIGN KEY ("chapter_id") REFERENCES "chapters"("id") ON DELETE CASCADE
);
CREATE INDEX "scenes_project_id_chapter_id_sort_order_idx" ON "scenes"("project_id", "chapter_id", "sort_order");

CREATE TABLE "manga_pages" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "chapter_id" UUID,
  "page_number" INTEGER NOT NULL,
  "layout_template" TEXT NOT NULL DEFAULT '4-panel-classic',
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "manga_pages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "manga_pages_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "manga_pages_chapter_id_fkey" FOREIGN KEY ("chapter_id") REFERENCES "chapters"("id") ON DELETE SET NULL
);
CREATE INDEX "manga_pages_project_id_deleted_at_idx" ON "manga_pages"("project_id", "deleted_at");

CREATE TABLE "assets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "asset_kind" TEXT NOT NULL DEFAULT 'UPLOAD',
  "filename" TEXT NOT NULL,
  "storage_provider" TEXT NOT NULL DEFAULT 'LOCAL',
  "storage_key" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL,
  "byte_size" BIGINT NOT NULL,
  "sha256" TEXT NOT NULL,
  "is_ai_generated" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "assets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "assets_storage_key_key" UNIQUE ("storage_key"),
  CONSTRAINT "assets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE
);
CREATE INDEX "assets_project_id_deleted_at_idx" ON "assets"("project_id", "deleted_at");

CREATE TABLE "activity_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "actor_id" UUID,
  "action_type" TEXT NOT NULL,
  "target_type" TEXT NOT NULL,
  "target_id" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "activity_logs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "activity_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL
);
CREATE INDEX "activity_logs_project_id_created_at_idx" ON "activity_logs"("project_id", "created_at" DESC);

CREATE TABLE "audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID,
  "actor_id" UUID,
  "event_type" TEXT NOT NULL,
  "before_state" JSONB,
  "after_state" JSONB,
  "ip_address" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_logs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL
);
CREATE INDEX "audit_logs_project_id_created_at_idx" ON "audit_logs"("project_id", "created_at" DESC);
CREATE INDEX "audit_logs_event_type_created_at_idx" ON "audit_logs"("event_type", "created_at" DESC);

CREATE TABLE "notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "project_id" UUID,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "link_url" TEXT,
  "read_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "notifications_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE
);
CREATE INDEX "notifications_user_id_read_at_created_at_idx" ON "notifications"("user_id", "read_at", "created_at" DESC);

CREATE TABLE "ai_generation_jobs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "requested_by_id" UUID NOT NULL,
  "capability" TEXT NOT NULL,
  "idempotency_key" TEXT NOT NULL,
  "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "max_attempts" INTEGER NOT NULL DEFAULT 3,
  "input_payload" JSONB NOT NULL,
  "error_code" TEXT,
  "error_message" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ,
  CONSTRAINT "ai_generation_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_generation_jobs_project_id_idempotency_key_key" UNIQUE ("project_id", "idempotency_key"),
  CONSTRAINT "ai_generation_jobs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "ai_generation_jobs_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id")
);
CREATE INDEX "ai_generation_jobs_project_id_status_idx" ON "ai_generation_jobs"("project_id", "status");

CREATE TABLE "outbox_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "aggregate_type" TEXT NOT NULL,
  "aggregate_id" TEXT NOT NULL,
  "event_type" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "published_at" TIMESTAMPTZ,
  "publish_attempts" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "outbox_events_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE
);
CREATE INDEX "outbox_events_unpublished_idx" ON "outbox_events"("created_at") WHERE "published_at" IS NULL;
