-- Phase 5: Structured Manga Composer (pages, panels, speech bubbles) & Visual Studio (ComfyUI jobs + variations)

ALTER TABLE "manga_pages"
  ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "canvas_width" INTEGER NOT NULL DEFAULT 800,
  ADD COLUMN IF NOT EXISTS "canvas_height" INTEGER NOT NULL DEFAULT 1132,
  ADD COLUMN IF NOT EXISTS "background_color" TEXT NOT NULL DEFAULT '#FAF6EE',
  ADD COLUMN IF NOT EXISTS "reading_direction" TEXT NOT NULL DEFAULT 'RTL';

CREATE TABLE IF NOT EXISTS "manga_panels" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "page_id" UUID NOT NULL,
  "asset_id" UUID,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "label" TEXT NOT NULL DEFAULT '',
  "x" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "y" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "width" DOUBLE PRECISION NOT NULL DEFAULT 300,
  "height" DOUBLE PRECISION NOT NULL DEFAULT 300,
  "rotation" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "border_width" DOUBLE PRECISION NOT NULL DEFAULT 3,
  "border_color" TEXT NOT NULL DEFAULT '#0E0D0C',
  "bg_color" TEXT NOT NULL DEFAULT '#EAE2D3',
  "crop_x" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "crop_y" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "crop_scale" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "manga_panels_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "manga_panels_page_id_fkey"
    FOREIGN KEY ("page_id") REFERENCES "manga_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "manga_panels_asset_id_fkey"
    FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "manga_panels_page_id_sort_order_idx" ON "manga_panels" ("page_id", "sort_order");
CREATE INDEX IF NOT EXISTS "manga_panels_project_id_idx" ON "manga_panels" ("project_id");

CREATE TABLE IF NOT EXISTS "speech_bubbles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "page_id" UUID NOT NULL,
  "panel_id" UUID,
  "character_id" UUID,
  "style" TEXT NOT NULL DEFAULT 'SPEECH',
  "speaker_label" TEXT NOT NULL DEFAULT '',
  "text" TEXT NOT NULL DEFAULT '',
  "x" DOUBLE PRECISION NOT NULL DEFAULT 80,
  "y" DOUBLE PRECISION NOT NULL DEFAULT 80,
  "width" DOUBLE PRECISION NOT NULL DEFAULT 180,
  "height" DOUBLE PRECISION NOT NULL DEFAULT 96,
  "tail_direction" TEXT NOT NULL DEFAULT 'BOTTOM',
  "font_size" DOUBLE PRECISION NOT NULL DEFAULT 15,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "speech_bubbles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "speech_bubbles_page_id_fkey"
    FOREIGN KEY ("page_id") REFERENCES "manga_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "speech_bubbles_page_id_sort_order_idx" ON "speech_bubbles" ("page_id", "sort_order");
CREATE INDEX IF NOT EXISTS "speech_bubbles_project_id_idx" ON "speech_bubbles" ("project_id");

CREATE TABLE IF NOT EXISTS "visual_generation_jobs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "requested_by_id" UUID NOT NULL,
  "capability" TEXT NOT NULL,
  "character_id" UUID,
  "reference_asset_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "prompt" TEXT NOT NULL,
  "negative_prompt" TEXT NOT NULL DEFAULT '',
  "width" INTEGER NOT NULL DEFAULT 768,
  "height" INTEGER NOT NULL DEFAULT 1024,
  "steps" INTEGER NOT NULL DEFAULT 24,
  "seed" INTEGER,
  "variations" INTEGER NOT NULL DEFAULT 2,
  "idempotency_key" TEXT NOT NULL,
  "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
  "error_code" TEXT,
  "error_message" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ,
  CONSTRAINT "visual_generation_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "visual_generation_jobs_project_id_idempotency_key_key" UNIQUE ("project_id", "idempotency_key"),
  CONSTRAINT "visual_generation_jobs_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "manga_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "visual_generation_jobs_requested_by_id_fkey"
    FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "visual_generation_jobs_project_id_created_at_idx"
  ON "visual_generation_jobs" ("project_id", "created_at" DESC);

CREATE TABLE IF NOT EXISTS "visual_variations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL,
  "job_id" UUID NOT NULL,
  "asset_id" UUID,
  "variation_index" INTEGER NOT NULL,
  "seed" INTEGER NOT NULL,
  "mime_type" TEXT NOT NULL DEFAULT 'image/png',
  "storage_key" TEXT,
  "approval_status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  "reviewed_by_id" UUID,
  "reviewed_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "visual_variations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "visual_variations_job_id_fkey"
    FOREIGN KEY ("job_id") REFERENCES "visual_generation_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "visual_variations_reviewed_by_id_fkey"
    FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "visual_variations_project_id_approval_status_created_at_idx"
  ON "visual_variations" ("project_id", "approval_status", "created_at" DESC);
