-- VERSE Phase 2B Creative Modules Migration
-- Adds World Lore, Timelines, Structured Characters + Relationships, Rich Text Scenes,
-- Dialogue Lines, Asset Tags, Immutable Document Versions, and Anchored Comment Threads.

ALTER TABLE "worlds" ADD COLUMN IF NOT EXISTS "factions_meta" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "characters"
  ADD COLUMN IF NOT EXISTS "age_label" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "gender_presentation" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "abilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "weaknesses" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "motivations" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "development_arc" TEXT NOT NULL DEFAULT '';

ALTER TABLE "scenes"
  ADD COLUMN IF NOT EXISTS "tiptap_json" JSONB,
  ADD COLUMN IF NOT EXISTS "word_count" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "assets"
  ADD COLUMN IF NOT EXISTS "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "lore_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "world_id" UUID,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'HISTORY',
  "content" TEXT NOT NULL DEFAULT '',
  "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "lore_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lore_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "lore_entries_world_id_fkey" FOREIGN KEY ("world_id") REFERENCES "worlds"("id") ON DELETE SET NULL
);
CREATE INDEX "lore_entries_project_id_deleted_at_idx" ON "lore_entries"("project_id", "deleted_at");

CREATE TABLE "story_timelines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "world_id" UUID,
  "name" TEXT NOT NULL,
  "era_label" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "story_timelines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "story_timelines_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "story_timelines_world_id_fkey" FOREIGN KEY ("world_id") REFERENCES "worlds"("id") ON DELETE SET NULL
);
CREATE INDEX "story_timelines_project_id_idx" ON "story_timelines"("project_id");

CREATE TABLE "timeline_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "timeline_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "date_label" TEXT NOT NULL DEFAULT '',
  "summary" TEXT NOT NULL DEFAULT '',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "timeline_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timeline_events_timeline_id_fkey" FOREIGN KEY ("timeline_id") REFERENCES "story_timelines"("id") ON DELETE CASCADE
);
CREATE INDEX "timeline_events_timeline_id_sort_order_idx" ON "timeline_events"("timeline_id", "sort_order");

CREATE TABLE "character_relationships" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "source_character_id" UUID NOT NULL,
  "target_character_id" UUID NOT NULL,
  "relationship_type" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "is_bidirectional" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "character_relationships_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "character_relationships_source_target_type_key" UNIQUE ("source_character_id", "target_character_id", "relationship_type"),
  CONSTRAINT "character_relationships_source_fkey" FOREIGN KEY ("source_character_id") REFERENCES "characters"("id") ON DELETE CASCADE,
  CONSTRAINT "character_relationships_target_fkey" FOREIGN KEY ("target_character_id") REFERENCES "characters"("id") ON DELETE CASCADE
);
CREATE INDEX "character_relationships_project_id_idx" ON "character_relationships"("project_id");

CREATE TABLE "dialogue_lines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "scene_id" UUID NOT NULL,
  "character_id" UUID,
  "speaker_label" TEXT NOT NULL,
  "line_text" TEXT NOT NULL,
  "emotion_cue" TEXT NOT NULL DEFAULT '',
  "delivery_style" TEXT NOT NULL DEFAULT 'SPEECH',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "dialogue_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "dialogue_lines_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "scenes"("id") ON DELETE CASCADE,
  CONSTRAINT "dialogue_lines_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE SET NULL
);
CREATE INDEX "dialogue_lines_scene_id_sort_order_idx" ON "dialogue_lines"("scene_id", "sort_order");

CREATE TABLE "document_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "entity_type" TEXT NOT NULL,
  "entity_id" UUID NOT NULL,
  "version_number" INTEGER NOT NULL,
  "label" TEXT NOT NULL DEFAULT '',
  "snapshot_payload" JSONB NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'MANUAL',
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "document_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "document_versions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "document_versions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL
);
CREATE INDEX "document_versions_project_entity_idx" ON "document_versions"("project_id", "entity_type", "entity_id", "version_number" DESC);

CREATE TABLE "comment_threads" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "target_type" TEXT NOT NULL,
  "target_id" UUID NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "created_by_id" UUID,
  "resolved_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "comment_threads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "comment_threads_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE,
  CONSTRAINT "comment_threads_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL
);
CREATE INDEX "comment_threads_project_target_idx" ON "comment_threads"("project_id", "target_type", "target_id");

CREATE TABLE "comments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "thread_id" UUID NOT NULL,
  "author_id" UUID,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ,
  CONSTRAINT "comments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "comments_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "comment_threads"("id") ON DELETE CASCADE,
  CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL
);
CREATE INDEX "comments_thread_id_created_at_idx" ON "comments"("thread_id", "created_at");
