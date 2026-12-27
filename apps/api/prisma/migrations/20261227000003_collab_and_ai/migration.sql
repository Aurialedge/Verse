-- Phase 3 & 4: Yjs collaborative state persistence + AI generation results & worker recovery locks

ALTER TABLE "ai_generation_jobs"
  ADD COLUMN IF NOT EXISTS "bull_job_id" TEXT,
  ADD COLUMN IF NOT EXISTS "locked_by" TEXT,
  ADD COLUMN IF NOT EXISTS "locked_at" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "next_retry_at" TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS "ai_generation_jobs_status_locked_at_idx"
  ON "ai_generation_jobs" ("status", "locked_at");

CREATE TABLE IF NOT EXISTS "ai_generation_results" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "job_id" UUID NOT NULL,
  "capability" TEXT NOT NULL,
  "target_type" TEXT NOT NULL DEFAULT 'SCENE',
  "target_id" UUID,
  "output_text" TEXT NOT NULL,
  "structured_output" JSONB,
  "model_name" TEXT NOT NULL DEFAULT 'unknown',
  "prompt_summary" TEXT NOT NULL DEFAULT '',
  "approval_status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  "reviewed_by_id" UUID,
  "review_note" TEXT NOT NULL DEFAULT '',
  "reviewed_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_generation_results_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_generation_results_job_id_key" UNIQUE ("job_id"),
  CONSTRAINT "ai_generation_results_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ai_generation_results_job_id_fkey"
    FOREIGN KEY ("job_id") REFERENCES "ai_generation_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ai_generation_results_reviewed_by_id_fkey"
    FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ai_generation_results_project_id_approval_status_created_at_idx"
  ON "ai_generation_results" ("project_id", "approval_status", "created_at" DESC);

CREATE TABLE IF NOT EXISTS "yjs_document_states" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "entity_type" TEXT NOT NULL DEFAULT 'SCENE',
  "entity_id" UUID NOT NULL,
  "state_update" BYTEA NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "yjs_document_states_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "yjs_document_states_entity_type_entity_id_key" UNIQUE ("entity_type", "entity_id"),
  CONSTRAINT "yjs_document_states_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "yjs_document_states_project_id_idx"
  ON "yjs_document_states" ("project_id");
