# 01 — VERSE System Architecture Document

> **Tagline:** "Your imagination. Your universe. Your manga."  
> **Source Baseline:** [Verse PGD.md](../../Verse%20PGD.md) (v1.0)  
> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. Architectural Philosophy

VERSE is architected as a **modular monolith core backend** paired with an **independently deployable Python AI engine** and **dedicated real-time collaboration infrastructure**.

This directly honors PGD §8.1: avoid premature microservices while enforcing strict module boundaries so high-load subsystems (collaboration WebSockets, image generation workers, PDF/PNG exporters) can be extracted later without rewriting domain logic.

### Core Non-Negotiable Principles
1. **Backend-Enforced Creation Modes & RBAC** — Frontend UI reflects policy, but every REST mutation, WebSocket event, and background job re-validates membership, role permissions, and AI policy server-side.
2. **Human-in-the-Loop AI** — AI outputs never silently mutate canonical story, character, or panel tables. Every generation lands as a reviewable record requiring explicit human approval.
3. **PostgreSQL as Source of Truth** — All persistent metadata, story hierarchies, structured canvas layouts, job states, CRDT snapshots, and audit logs live in PostgreSQL. Redis is strictly ephemeral (cache, rate limits, BullMQ coordination, live presence).
4. **Resilience to AI Outages** — When FastAPI, Ollama, or ComfyUI is unreachable, all manual creation, collaboration, asset management, and manga composition features remain 100% operational.
5. **Structured Manga Composition** — Speech bubbles, dialogue text, and panel frames are stored as structured scene-graph data and rendered by the browser canvas engine (`React Konva`), never baked into diffusion images.

---

## 2. High-Level System Topology

```mermaid
flowchart TB
  subgraph Client["Client Tier (Browser)"]
    Web["apps/web — Next.js App Router (React + TS)"]
    Editor["TipTap + Yjs CRDT Editor"]
    Canvas["React Konva Manga Composer"]
    State["TanStack Query + Zustand"]
  end

  subgraph Edge["Edge / Reverse Proxy"]
    Proxy["Nginx / Reverse Proxy (TLS, CORS, Upload Limits)"]
  end

  subgraph Core["Core Modular Monolith — apps/api (NestJS)"]
    REST["REST API (/api/v1) + Guards + Zod Validation"]
    CollabGW["Socket.IO Gateway (/collab) — Presence & Yjs Sync"]
    Policy["AI Policy Gateway (Mode + Capability + Role)"]
    Outbox["Transactional Outbox Relay"]
    Workers["BullMQ Workers (story-ai, image-gen, analysis, export)"]
  end

  subgraph Data["Persistence & Coordination"]
    PG[("PostgreSQL 16 + pgvector")]
    Redis[("Redis 7 (Cache / Queues / Rate Limit / PubSub)")]
    Obj[("MinIO / S3 Object Storage")]
  end

  subgraph AI["Independent AI Service — services/ai-engine (FastAPI)"]
    FastAPI["FastAPI (/internal/v1/*) — Service-Token Auth"]
    LLM["LLM Adapter (Ollama / Qwen / Pluggable)"]
    Img["Image Adapter (ComfyUI / SD 1.5 / LoRA / Upscale)"]
    Mem["Hierarchical Narrative Memory + Pydantic Validators"]
  end

  subgraph Obs["Observability Stack"]
    OTel["OpenTelemetry Collector"]
    Prom["Prometheus"]
    Graf["Grafana"]
  end

  Web --> Proxy
  Editor --> Proxy
  Canvas --> Proxy
  State --> Proxy
  Proxy --> REST
  Proxy --> CollabGW

  REST --> PG
  REST --> Redis
  REST --> Obj
  REST --> Policy
  Policy --> Outbox
  Outbox --> PG
  Outbox --> Redis
  Redis --> Workers

  CollabGW --> Redis
  CollabGW --> PG

  Workers --> FastAPI
  Workers --> PG
  Workers --> Obj

  FastAPI --> LLM
  FastAPI --> Img
  FastAPI --> Mem
  Mem --> PG

  Core --> OTel
  AI --> OTel
  OTel --> Prom
  Prom --> Graf
```

---

## 3. Deep Dive: The Three AI Creation Modes

The Creation Mode system is enforced at the **domain authorization boundary** inside `apps/api`:

```mermaid
flowchart TD
  Req["Incoming AI Request (POST /api/v1/projects/:id/ai/* or /generations)"]
  Auth["1. JwtAuthGuard — Verify active session & user"]
  Member["2. ProjectMembershipGuard — Verify non-removed member in project"]
  Role["3. PermissionsGuard — Verify role holds capability permission"]
  LoadPolicy["4. AiPolicyGuard — Load authoritative ai_policies row from PostgreSQL"]
  ModeCheck{"Project Creation Mode"}

  DenyCreator["403 AI_DISABLED_IN_CREATOR_MODE + audit log"]
  CapCheck{"Is requested capability enabled in ai_policies?"}
  DenyCap["403 AI_CAPABILITY_DISABLED + audit log"]
  AvailCheck{"AI Circuit Breaker OPEN?"}
  Unavailable["503 AI_SERVICE_UNAVAILABLE (graceful message)"]
  Idem["5. Idempotency Check (UNIQUE project_id + idempotency_key)"]
  Tx["6. DB Transaction: INSERT ai_generation_jobs + outbox_events"]
  Queue["7. Outbox Relay -> BullMQ -> Worker -> FastAPI -> generation_results (PENDING_REVIEW)"]

  Req --> Auth --> Member --> Role --> LoadPolicy --> ModeCheck
  ModeCheck -->|CREATOR| DenyCreator
  ModeCheck -->|LIMITED_AI| CapCheck
  CapCheck -->|Disabled| DenyCap
  CapCheck -->|Enabled| AvailCheck
  ModeCheck -->|AI_ASSISTANCE| AvailCheck
  AvailCheck -->|Open| Unavailable
  AvailCheck -->|Closed/Half-Open| Idem --> Tx --> Queue
```

### The 9 Configurable Capabilities (`LIMITED_AI`)
1. `STORY_GENERATION` — Story arcs, outlines, scene expansion, plot ideas
2. `CHARACTER_GENERATION` — Profiles, backstories, personalities, relationship suggestions
3. `DIALOGUE_ASSISTANCE` — Dialogue drafts, tone rewrites, character-voice checks
4. `PLOT_ANALYSIS` — Plot-hole detection, pacing feedback, tension arcs
5. `GRAMMAR_ASSISTANCE` — Proofreading, spelling, clarity suggestions
6. `CHARACTER_IMAGE_GENERATION` — Reference sheets, expressions, poses
7. `BACKGROUND_GENERATION` — Environmental and location backdrops
8. `PANEL_GENERATION` — Individual manga panel artwork
9. `CONTINUITY_CHECKS` — Cross-chapter lore, timeline, and character trait consistency

### Safe Mode-Transition Rules
- Switching modes requires `project.policy.update` permission (`Owner`, or `Admin` if delegated).
- Every mode or capability change writes an immutable `audit_logs` record with `{ actorId, previousMode, nextMode, previousCapabilities, nextCapabilities, reason, timestamp }`.
- Existing story, character, and visual content is **never deleted or altered** when changing modes.
- When switching from `AI_ASSISTANCE` to `CREATOR` (or disabling a capability in `LIMITED_AI`):
  - `PENDING` / `QUEUED` jobs for disallowed capabilities immediately transition to `CANCELLED`.
  - `PROCESSING` jobs transition to `CANCEL_REQUESTED`; workers check job status before committing results and discard outputs cleanly if cancelled.
  - Completed `PENDING_REVIEW` suggestions remain inspectable as historical read-only drafts or can be discarded/archived; new approvals of disallowed AI capabilities are explicitly labeled with provenance.

---

## 4. Real-Time Collaboration Architecture (Yjs + Socket.IO)

```mermaid
sequenceDiagram
  participant A as Client A (TipTap + Yjs)
  participant B as Client B (TipTap + Yjs)
  participant GW as NestJS Socket.IO (/collab)
  participant R as Redis Adapter / Presence
  participant DB as PostgreSQL

  A->>GW: connect (HTTP-only session cookie)
  GW->>DB: Verify session + project membership + doc read permission
  GW->>R: Register presence (userId, projectId, docId, color)
  GW-->>A: room joined + active presence list

  A->>GW: yjs:sync-step-1 (state vector)
  GW->>DB: Load latest document_snapshot + subsequent document_updates
  GW-->>A: yjs:sync-step-2 (missing CRDT delta)

  A->>GW: yjs:update (binary delta, seq)
  GW->>DB: Verify caller still holds write permission
  GW->>DB: Append to document_updates (batched/debounced)
  GW->>R: Publish to project room across API instances
  R-->>B: yjs:update (Client B merges CRDT seamlessly)

  Note over GW,DB: Every N updates or T minutes: compact into document_snapshots
  Note over GW,R: When member is removed -> emit auth:revoked & disconnect sockets
```

### Key Collaboration Guarantees
- **Auth on Every Handshake & Subscription**: Socket connections validate the HTTP-only cookie; joining a project or document room re-checks `project_members` and role permissions (`Viewer` cannot emit `yjs:update`).
- **Immediate Revocation**: Removing a member or downgrading them to `Viewer` publishes a Redis control event that disconnects or downgrades their live sockets immediately.
- **No Silent Overwrites**: Text bodies use Yjs CRDT merges; structured metadata (`title`, `status`, `sort_order`, `ai_policies`, panel positions) uses **optimistic concurrency control** via integer `version` checks (`409 CONFLICT` on stale update).
- **Offline Reconnection**: Local Yjs client buffers edits while disconnected and re-syncs cleanly using state vectors on reconnect.

---

## 5. Asynchronous Job Lifecycle & Reliability

### States
`PENDING` → `QUEUED` → `PROCESSING` → `COMPLETED` | `FAILED` | `CANCEL_REQUESTED` → `CANCELLED`

### Reliability Mechanisms
- **Transactional Outbox (`outbox_events`)**: Job row and outbox event commit in the **same PostgreSQL transaction**. A lightweight relay dispatches unpublished outbox rows to BullMQ and marks them published — preventing "DB committed but Redis never got the job."
- **Idempotency**: Client supplies `Idempotency-Key` header (stored with `UNIQUE(project_id, idempotency_key)`). Repeated requests return the existing job record instead of queuing duplicate LLM/GPU work.
- **Retry Policy & Backoff**: Transient network/timeout errors retry up to 3× with exponential backoff + jitter (`2s`, `8s`, `32s`). Schema validation or policy errors do **not** blindly retry.
- **Worker Leases & Stale Recovery**: Workers stamp `worker_id` + `lease_expires_at` + periodic heartbeat. A recovery sweep re-queues `PROCESSING` jobs whose lease expired after a worker crash.
- **Dead-Letter Handling**: Exhausted retries move to a failed/DLQ inspection state with structured error metadata and manual retry trigger.
- **Graceful Shutdown**: On `SIGTERM`, workers stop picking up new jobs, finish or checkpoint active leases, and close connections cleanly.

---

## 6. Hierarchical Narrative Memory (AI Context)

To avoid stuffing entire manuscripts into an LLM context window (PGD §11.6):

1. **Universe Memory**: Genre, world rules, power systems, factions, established historical facts.
2. **Character Memory**: Structured profile + relationships + recent character development milestones for characters linked to the active scene.
3. **Arc Memory**: Arc synopsis, central conflict, active foreshadowing threads.
4. **Chapter Memory**: Prior chapter summary + current chapter outline.
5. **Scene Context**: Preceding scene ending + active scene text + dialogue lines + semantic matches from `embeddings_metadata` (`pgvector`).

Every memory record retains `source_type`, `source_id`, and `verification_status` (`CANON`, `PROPOSED`, `UNVERIFIED`) so the prompt clearly separates established canon from AI drafts.

---

## 7. Manga Visual & Composition Architecture

```text
Story → Chapter → Scene → Panel Spec → Visual Prompt (w/ Character Refs)
  → Async ComfyUI Job → Raw Artwork Asset (MinIO)
  → Human Approval Gate
  → React Konva Manga Composer (Panel Geometry + Image Crop + Editable Speech Bubbles + SFX)
  → Structured JSON saved in PostgreSQL (manga_pages + panels)
  → Export Worker (High-Res PNG / Multi-Page PDF via sharp/pdfkit or client preview export)
```

- **Storage Isolation**: Binaries live strictly in MinIO / S3-compatible object storage (or local FS driver in zero-Docker dev). PostgreSQL stores `storage_key`, `mime_type`, `byte_size`, `width`, `height`, `sha256`, and version lineage.
- **Download Security**: Assets are served via backend-authorized signed URLs or authenticated proxy streams — never world-readable public buckets for private projects.

---

## 8. Observability, Security & Graceful Degradation

- **Structured Logging**: `pino` JSON logs with `requestId`, `traceId`, `userId`, `projectId`, `jobId` (redacting passwords, tokens, cookies, API keys).
- **Metrics & Tracing**: OpenTelemetry SDK → Prometheus scrape (`/metrics`) → Grafana dashboards (API p95, error rate, BullMQ depth, worker lease timeouts, Redis/PG pool health, AI latency & fallback count).
- **Security Controls**:
  - `argon2` / `bcryptjs` password hashing.
  - `HttpOnly`, `SameSite=Lax`, `Secure` (prod) session cookies + CSRF token verification on mutating cookie routes.
  - `helmet`, strict CORS allow-list, global rate limiting (`@nestjs/throttler` backed by Redis) with tighter limits on `/auth/*` and `/ai/*`.
  - File uploads validated by extension + magic-byte MIME inspection + size cap + project storage quota check.
  - Prompt-injection boundary: user story content is passed as delimited data blocks inside FastAPI prompts, never concatenated into system instruction authority; outputs validated with strict Pydantic schemas.
- **AI Service Circuit Breaker**: Tracks rolling failure rate to FastAPI; when tripped, AI endpoints fail fast with `503 AI_SERVICE_UNAVAILABLE` and the UI displays an unobtrusive offline indicator while keeping all non-AI workflows fully active.

---

## 9. Architectural Risks & Mitigations

| # | Risk | Severity | Likelihood | Mitigation |
|---|---|---|---|---|
| R1 | **Character visual inconsistency across panels** | High | High | Structured character visual tags, approved reference sheets, image-conditioning workflow (IP-Adapter/ControlNet), LoRA plug-in seam, manual regen & crop tools. |
| R2 | **AI overwriting canonical creator work** | Critical | Medium | Hard separation between `generation_results` (pending) and canonical tables; explicit approval endpoint; immutable `document_versions`. |
| R3 | **Creation-mode bypass via stale client or direct API call** | Critical | Medium | Backend `AiPolicyGuard` reads authoritative DB row on every request and worker commit; audit log on every change. |
| R4 | **Yjs document bloat & slow room joins** | Medium | High | Periodic compaction into `document_snapshots` + pruning old `document_updates`; lazy load docs only when opened. |
| R5 | **GPU / ComfyUI saturation or long stalls** | High | High | Dedicated `image-gen` queue with strict concurrency caps, per-project quotas, idempotency keys, lease expiration, and graceful cancellation. |
| R6 | **Cross-project data or asset leak** | Critical | Low | Mandatory `project_id` scoping in repository helpers, composite checks on nested IDs, authenticated asset access, automated negative RBAC integration tests. |
| R7 | **Local dev environment friction (no GPU / no Python / no pnpm)** | Medium | High | npm workspaces, pluggable `local` FS storage driver, mock/offline AI circuit breaker, optional Docker Compose profiles (`core` vs `ai` vs `monitoring`). |
| R8 | **Large Konva canvas performance degradation** | Medium | Medium | Thumbnail previews for gallery/asset drawer, lazy image decoding, layer caching for static frames, page-scoped rendering. |

---

## 10. Resolved Missing Decisions (Recommendations)

| Gap in PGD | Recommended Decision |
|---|---|
| Package manager | **npm workspaces** (`npm 10.9.3` is already installed; avoids requiring `pnpm`). |
| Auth token strategy | Short-lived JWT access token (`15m`) + rotating opaque refresh token (`7d` / `30d` remember-me) stored hashed in `sessions`, both `HttpOnly` cookies + CSRF header. |
| Password hashing | `bcryptjs` (pure JS fallback avoiding Windows native build issues) or `argon2` where supported cleanly. |
| Manga export engine | Client-side instant PNG/single-page preview via Konva + server-side async multi-page PDF/ZIP export worker (`publishing_exports`). |
| Image generation fallback | Clearly typed `ImageProvider` interface in FastAPI with `ComfyUIProvider` + `DisabledProvider` (never fake-generated images silently presented as real AI output). |
| Embedding model & dimensions | Configurable `EMBEDDING_DIM` (default `768`, e.g., `nomic-embed-text` via Ollama) with `pgvector` HNSW index. |
| Phase 1 frontend persistence | Typed repository abstraction in `apps/web/lib/api/` with a clearly marked local preview store during Phase 1, replaced directly by live NestJS `/api/v1` endpoints starting in Phase 2. |
| Reading direction | Support both **Right-to-Left (Manga)** and **Left-to-Right (Comic/Webtoon)** per project via `reading_direction` column on `manga_projects`. |
| Git & Secret Hygiene | Initialize git inside `s:\Projects\Verse`, connect remote `https://github.com/Aurialedge/Verse.git`, enforce strict `.gitignore` + pre-commit secret checklist so `.env`, API keys, tokens, and local uploads are never committed. |
