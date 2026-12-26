# 04 — VERSE Database ER Diagram & Schema Specification

> **Engine:** PostgreSQL 16 + `pgvector` extension  
> **ORM:** Prisma (with raw SQL migrations for `pgvector`, partial unique indexes, and CHECK constraints)  
> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
  %% ─── IDENTITY ───
  USERS ||--|| USER_PROFILES : "has"
  USERS ||--o{ SESSIONS : "owns"
  USERS ||--o{ PROJECT_MEMBERS : "joins"
  USERS ||--o{ NOTIFICATIONS : "receives"

  %% ─── PROJECTS & RBAC ───
  MANGA_PROJECTS ||--o{ PROJECT_MEMBERS : "has"
  MANGA_PROJECTS ||--o{ PROJECT_INVITATIONS : "issues"
  ROLES ||--o{ PROJECT_MEMBERS : "assigns"
  ROLES ||--o{ ROLE_PERMISSIONS : "grants"
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : "included_in"
  MANGA_PROJECTS ||--|| AI_POLICIES : "enforces"

  %% ─── UNIVERSE ───
  MANGA_PROJECTS ||--|| WORLDS : "contains"
  WORLDS ||--o{ CHARACTERS : "populates"
  WORLDS ||--o{ LOCATIONS : "maps"
  WORLDS ||--o{ LORE_ENTRIES : "documents"
  WORLDS ||--o{ STORY_TIMELINES : "tracks"
  STORY_TIMELINES ||--o{ TIMELINE_EVENTS : "orders"
  CHARACTERS ||--o{ CHARACTER_RELATIONSHIPS : "source"
  CHARACTERS ||--o{ CHARACTER_RELATIONSHIPS : "target"
  CHARACTERS ||--o{ CHARACTER_REFERENCES : "references"

  %% ─── STORY ───
  MANGA_PROJECTS ||--o{ STORY_ARCS : "structures"
  STORY_ARCS ||--o{ CHAPTERS : "contains"
  CHAPTERS ||--o{ SCENES : "sequences"
  SCENES ||--o{ DIALOGUE_LINES : "contains"
  SCENES ||--o{ SCENE_CHARACTERS : "features"
  CHARACTERS ||--o{ SCENE_CHARACTERS : "appears_in"
  SCENES ||--o{ SCENE_LOCATIONS : "set_in"
  LOCATIONS ||--o{ SCENE_LOCATIONS : "hosts"
  CHAPTERS ||--o{ DOCUMENT_VERSIONS : "versions"
  SCENES ||--o{ DOCUMENT_SNAPSHOTS : "snapshots"
  SCENES ||--o{ DOCUMENT_UPDATES : "crdt_deltas"

  %% ─── VISUAL & PUBLISHING ───
  CHAPTERS ||--o{ MANGA_PAGES : "lays_out"
  MANGA_PAGES ||--o{ PANELS : "frames"
  MANGA_PAGES ||--o{ SPEECH_BUBBLES : "letters"
  MANGA_PROJECTS ||--o{ ASSETS : "stores"
  ASSETS ||--o{ PANELS : "fills"
  ASSETS ||--o{ CHARACTER_REFERENCES : "backs"
  CHAPTERS ||--o{ PUBLISHING_EXPORTS : "exports"

  %% ─── COLLABORATION ───
  MANGA_PROJECTS ||--o{ COMMENT_THREADS : "hosts"
  COMMENT_THREADS ||--o{ COMMENTS : "contains"
  MANGA_PROJECTS ||--o{ ACTIVITY_LOGS : "records"
  MANGA_PROJECTS ||--o{ AUDIT_LOGS : "audits"

  %% ─── AI & RELIABILITY ───
  MANGA_PROJECTS ||--o{ AI_GENERATION_JOBS : "queues"
  AI_GENERATION_JOBS ||--o{ GENERATION_RESULTS : "produces"
  AI_GENERATION_JOBS ||--o{ AI_USAGE_LOGS : "meters"
  MANGA_PROJECTS ||--o{ AI_CONVERSATIONS : "holds"
  AI_CONVERSATIONS ||--o{ AI_MESSAGES : "contains"
  MANGA_PROJECTS ||--o{ STORY_MEMORIES : "indexes"
  PROMPT_VERSIONS ||--o{ AI_GENERATION_JOBS : "used_by"
  MANGA_PROJECTS ||--o{ EMBEDDINGS_METADATA : "embeds"
  MANGA_PROJECTS ||--o{ OUTBOX_EVENTS : "dispatches"

  USERS {
    uuid id PK
    citext email UK
    text password_hash
    boolean email_verified
    timestamptz created_at
    timestamptz updated_at
    timestamptz deleted_at
  }

  USER_PROFILES {
    uuid id PK
    uuid user_id FK
    text display_name
    text handle UK
    text bio
    text avatar_asset_key
    text primary_craft
    text preferred_theme
    text default_creation_mode
    timestamptz updated_at
  }

  SESSIONS {
    uuid id PK
    uuid user_id FK
    text refresh_token_hash UK
    text user_agent
    text ip_address
    timestamptz expires_at
    timestamptz revoked_at
    timestamptz created_at
  }

  MANGA_PROJECTS {
    uuid id PK
    uuid owner_id FK
    text title
    text slug
    text description
    text genre
    text cover_asset_key
    enum creation_mode "CREATOR | AI_ASSISTANCE | LIMITED_AI"
    enum reading_direction "RTL | LTR"
    enum status "DRAFT | ACTIVE | ON_HIATUS | COMPLETED | ARCHIVED"
    bigint storage_quota_bytes
    bigint storage_used_bytes
    int version "optimistic lock"
    timestamptz created_at
    timestamptz updated_at
    timestamptz deleted_at
  }

  ROLES {
    uuid id PK
    text key UK "OWNER | ADMIN | WRITER | ILLUSTRATOR | EDITOR | VIEWER"
    text label
    text description
    boolean is_system
  }

  PERMISSIONS {
    uuid id PK
    text key UK "e.g. story.write, ai.policy.update"
    text category
  }

  ROLE_PERMISSIONS {
    uuid role_id FK
    uuid permission_id FK
  }

  PROJECT_MEMBERS {
    uuid id PK
    uuid project_id FK
    uuid user_id FK
    uuid role_id FK
    uuid invited_by FK
    timestamptz joined_at
    timestamptz removed_at
  }

  PROJECT_INVITATIONS {
    uuid id PK
    uuid project_id FK
    text invitee_email
    uuid role_id FK
    text token_hash UK
    uuid invited_by FK
    enum status "PENDING | ACCEPTED | DECLINED | REVOKED | EXPIRED"
    timestamptz expires_at
    timestamptz created_at
  }

  AI_POLICIES {
    uuid id PK
    uuid project_id FK UK
    boolean story_generation
    boolean character_generation
    boolean dialogue_assistance
    boolean plot_analysis
    boolean grammar_assistance
    boolean character_image_generation
    boolean background_generation
    boolean panel_generation
    boolean continuity_checks
    int version "optimistic lock"
    uuid updated_by FK
    timestamptz updated_at
  }

  WORLDS {
    uuid id PK
    uuid project_id FK UK
    text name
    text description
    text genre
    text setting_summary
    text historical_background
    text rules_and_laws
    text power_systems
    jsonb factions_meta
    int version
    timestamptz updated_at
  }

  CHARACTERS {
    uuid id PK
    uuid project_id FK
    uuid world_id FK
    text name
    text age_label
    text gender_presentation
    text role_type "PROTAGONIST | ANTAGONIST | SUPPORTING | MINOR"
    text personality
    text backstory
    text physical_appearance
    text[] abilities
    text[] weaknesses
    text motivations
    text development_arc
    jsonb visual_tags
    int version
    timestamptz created_at
    timestamptz updated_at
    timestamptz deleted_at
  }

  CHARACTER_RELATIONSHIPS {
    uuid id PK
    uuid project_id FK
    uuid source_character_id FK
    uuid target_character_id FK
    text relationship_type
    text description
    boolean is_bidirectional
  }

  CHARACTER_REFERENCES {
    uuid id PK
    uuid project_id FK
    uuid character_id FK
    uuid asset_id FK
    text ref_kind "SHEET | EXPRESSION | POSE | OUTFIT"
    boolean is_primary
    boolean is_approved
    timestamptz created_at
  }

  LOCATIONS {
    uuid id PK
    uuid project_id FK
    uuid world_id FK
    text name
    text region
    text atmosphere
    text description
    jsonb visual_notes
    uuid cover_asset_id FK
    int version
    timestamptz deleted_at
  }

  LORE_ENTRIES {
    uuid id PK
    uuid project_id FK
    uuid world_id FK
    text title
    text category "HISTORY | FACTION | ARTIFACT | RULE | CULTURE | MYTH"
    text content
    text[] tags
    int version
    timestamptz deleted_at
  }

  STORY_TIMELINES {
    uuid id PK
    uuid project_id FK
    uuid world_id FK
    text name
    text era_label
  }

  TIMELINE_EVENTS {
    uuid id PK
    uuid timeline_id FK
    text title
    text date_label
    text summary
    int sort_order
  }

  STORY_ARCS {
    uuid id PK
    uuid project_id FK
    text title
    text summary
    int sort_order
    enum status "PLANNED | IN_PROGRESS | COMPLETED"
    int version
    timestamptz deleted_at
  }

  CHAPTERS {
    uuid id PK
    uuid project_id FK
    uuid arc_id FK
    int chapter_number
    text title
    text summary
    enum status "DRAFT | IN_REVIEW | APPROVED | PUBLISHED"
    int sort_order
    int version
    timestamptz created_at
    timestamptz updated_at
    timestamptz deleted_at
  }

  SCENES {
    uuid id PK
    uuid project_id FK
    uuid chapter_id FK
    text title
    text summary
    text prose_content
    jsonb tiptap_json
    int word_count
    int sort_order
    enum status "DRAFT | IN_REVIEW | APPROVED"
    int version
    timestamptz created_at
    timestamptz updated_at
    timestamptz deleted_at
  }

  DIALOGUE_LINES {
    uuid id PK
    uuid project_id FK
    uuid scene_id FK
    uuid character_id FK
    text speaker_label
    text line_text
    text emotion_cue
    text delivery_style "SPEECH | THOUGHT | SHOUT | WHISPER | NARRATION"
    int sort_order
    timestamptz updated_at
  }

  SCENE_CHARACTERS {
    uuid scene_id FK
    uuid character_id FK
  }

  SCENE_LOCATIONS {
    uuid scene_id FK
    uuid location_id FK
  }

  DOCUMENT_VERSIONS {
    uuid id PK
    uuid project_id FK
    text entity_type "CHAPTER | SCENE"
    uuid entity_id
    int version_number
    text label
    jsonb snapshot_payload
    uuid created_by FK
    text source "MANUAL | AI_APPROVED | RESTORE"
    timestamptz created_at
  }

  DOCUMENT_SNAPSHOTS {
    uuid id PK
    uuid project_id FK
    uuid scene_id FK
    bytea yjs_state
    int last_update_seq
    timestamptz created_at
  }

  DOCUMENT_UPDATES {
    bigserial seq PK
    uuid project_id FK
    uuid scene_id FK
    bytea yjs_delta
    uuid actor_id FK
    timestamptz created_at
  }

  MANGA_PAGES {
    uuid id PK
    uuid project_id FK
    uuid chapter_id FK
    int page_number
    text layout_template
    int canvas_width
    int canvas_height
    int gutter_px
    text background_hex
    int version
    timestamptz updated_at
    timestamptz deleted_at
  }

  PANELS {
    uuid id PK
    uuid project_id FK
    uuid page_id FK
    uuid scene_id FK
    uuid asset_id FK
    real x
    real y
    real width
    real height
    real rotation
    int z_index
    real border_width
    text border_color
    jsonb crop_state
    jsonb clip_polygon
    text prompt_notes
    timestamptz updated_at
  }

  SPEECH_BUBBLES {
    uuid id PK
    uuid project_id FK
    uuid page_id FK
    uuid panel_id FK
    uuid dialogue_line_id FK
    text bubble_style "SPEECH | THOUGHT | SHOUT | NARRATION | SFX"
    text text_content
    real x
    real y
    real width
    real height
    real tail_x
    real tail_y
    jsonb typography_style
    int z_index
  }

  ASSETS {
    uuid id PK
    uuid project_id FK
    uuid uploaded_by FK
    text asset_kind "CHARACTER_REF | BACKGROUND | PANEL | UPLOAD | EXPORT"
    text filename
    text storage_provider "MINIO | LOCAL"
    text storage_key UK
    text thumbnail_key
    text mime_type
    bigint byte_size
    int width
    int height
    text sha256
    text[] tags
    int asset_version
    uuid parent_asset_id FK
    boolean is_ai_generated
    timestamptz created_at
    timestamptz deleted_at
  }

  PUBLISHING_EXPORTS {
    uuid id PK
    uuid project_id FK
    uuid chapter_id FK
    uuid requested_by FK
    text format "PNG_ZIP | PDF | METADATA_JSON"
    int scale_factor
    enum status "PENDING | PROCESSING | COMPLETED | FAILED"
    text storage_key
    text error_message
    timestamptz created_at
    timestamptz completed_at
  }

  COMMENT_THREADS {
    uuid id PK
    uuid project_id FK
    text target_type "CHAPTER | SCENE | PANEL | ASSET"
    uuid target_id
    jsonb anchor_meta
    enum status "OPEN | RESOLVED"
    uuid created_by FK
    timestamptz resolved_at
    timestamptz created_at
  }

  COMMENTS {
    uuid id PK
    uuid thread_id FK
    uuid author_id FK
    text body
    timestamptz created_at
    timestamptz updated_at
    timestamptz deleted_at
  }

  ACTIVITY_LOGS {
    uuid id PK
    uuid project_id FK
    uuid actor_id FK
    text action_type
    text target_type
    uuid target_id
    jsonb metadata
    timestamptz created_at
  }

  AUDIT_LOGS {
    uuid id PK
    uuid project_id FK
    uuid actor_id FK
    text event_type "MODE_CHANGED | POLICY_UPDATED | ROLE_CHANGED | MEMBER_REMOVED | AI_DENIED"
    jsonb before_state
    jsonb after_state
    text ip_address
    timestamptz created_at
  }

  NOTIFICATIONS {
    uuid id PK
    uuid user_id FK
    uuid project_id FK
    text kind "INVITE | COMMENT | APPROVAL | JOB_DONE | JOB_FAILED | SYSTEM"
    text title
    text body
    text link_url
    timestamptz read_at
    timestamptz created_at
  }

  AI_GENERATION_JOBS {
    uuid id PK
    uuid project_id FK
    uuid requested_by FK
    text capability
    text idempotency_key
    enum status "PENDING | QUEUED | PROCESSING | COMPLETED | FAILED | CANCEL_REQUESTED | CANCELLED"
    int priority
    int attempt_count
    int max_attempts
    text worker_id
    timestamptz lease_expires_at
    jsonb input_payload
    uuid prompt_version_id FK
    text error_code
    text error_message
    timestamptz created_at
    timestamptz updated_at
    timestamptz completed_at
  }

  GENERATION_RESULTS {
    uuid id PK
    uuid project_id FK
    uuid job_id FK
    text result_type "STORY | CHARACTER | DIALOGUE | ANALYSIS | IMAGE"
    jsonb structured_output
    uuid asset_id FK
    enum review_status "PENDING_REVIEW | APPROVED | REJECTED | ARCHIVED"
    uuid reviewed_by FK
    timestamptz reviewed_at
    timestamptz created_at
  }

  AI_USAGE_LOGS {
    uuid id PK
    uuid project_id FK
    uuid job_id FK
    text provider
    text model_name
    int input_tokens
    int output_tokens
    int duration_ms
    timestamptz created_at
  }

  AI_CONVERSATIONS {
    uuid id PK
    uuid project_id FK
    uuid user_id FK
    uuid scene_id FK
    text title
    timestamptz created_at
  }

  AI_MESSAGES {
    uuid id PK
    uuid conversation_id FK
    text role "USER | ASSISTANT | SYSTEM"
    text content
    uuid generation_job_id FK
    timestamptz created_at
  }

  STORY_MEMORIES {
    uuid id PK
    uuid project_id FK
    text tier "UNIVERSE | CHARACTER | ARC | CHAPTER | SCENE"
    text source_type
    uuid source_id
    text fact_summary
    text verification_status "CANON | PROPOSED | UNVERIFIED"
    timestamptz updated_at
  }

  PROMPT_VERSIONS {
    uuid id PK
    text capability
    text version_tag UK
    text template_text
    jsonb schema_definition
    boolean is_active
    timestamptz created_at
  }

  EMBEDDINGS_METADATA {
    uuid id PK
    uuid project_id FK
    text source_type
    uuid source_id
    text content_chunk
    vector embedding "vector(768)"
    text model_name
    timestamptz updated_at
  }

  OUTBOX_EVENTS {
    uuid id PK
    uuid project_id FK
    text aggregate_type
    uuid aggregate_id
    text event_type
    jsonb payload
    timestamptz published_at
    int publish_attempts
    timestamptz created_at
  }
```

---

## 2. Database Standards & Key Constraints

1. **Primary Keys**: `UUID v4` (or `v7` in app layer for time-ordered index locality); `document_updates.seq` uses `BIGSERIAL` for strict monotonic CRDT replay ordering.
2. **Project Isolation**: Nearly every domain table carries `project_id UUID NOT NULL` with a composite index leading with `project_id` (`(project_id, updated_at DESC)` or `(project_id, sort_order)`).
3. **Unique Constraints**:
   - `UNIQUE(project_id, user_id)` on `project_members`
   - `UNIQUE(project_id, idempotency_key)` on `ai_generation_jobs`
   - `UNIQUE(arc_id, chapter_number)` (partial `WHERE deleted_at IS NULL`) on `chapters`
   - `UNIQUE(chapter_id, page_number)` (partial `WHERE deleted_at IS NULL`) on `manga_pages`
   - `UNIQUE(source_character_id, target_character_id, relationship_type)` on `character_relationships`
4. **Optimistic Concurrency Control**: `version INT NOT NULL DEFAULT 1` on `manga_projects`, `ai_policies`, `worlds`, `characters`, `locations`, `lore_entries`, `story_arcs`, `chapters`, `scenes`, `manga_pages`. Every `PATCH` matches `WHERE id = $1 AND version = $2` and increments atomically, returning `409` on mismatch.
5. **Soft Deletes**: `deleted_at TIMESTAMPTZ NULL` on recoverable creator entities (`manga_projects`, `characters`, `locations`, `lore_entries`, `story_arcs`, `chapters`, `scenes`, `manga_pages`, `assets`, `comments`).
6. **pgvector Indexing**: Raw SQL migration runs `CREATE EXTENSION IF NOT EXISTS vector;` and creates an HNSW index on `embeddings_metadata(embedding vector_cosine_ops)` scoped via `project_id` filter during retrieval.
7. **Outbox Partial Index**: `CREATE INDEX idx_outbox_unpublished ON outbox_events (created_at) WHERE published_at IS NULL;` keeps polling fast and near-zero cost.
8. **No Giant Manuscript Blob**: Story arcs, chapters, scenes, dialogue lines, panels, and speech bubbles are first-class relational rows. `JSONB` is strictly limited to genuinely flexible styling/crop/tag/configuration payloads.
