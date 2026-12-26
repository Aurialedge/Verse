# 05 — VERSE Backend Module Architecture

> **Core Backend:** NestJS Modular Monolith (`apps/api`, TypeScript, Prisma, Socket.IO, BullMQ)  
> **AI Engine:** Independently Deployable Python FastAPI Service (`services/ai-engine`)  
> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. The 18 Core Backend Modules (PGD §8.4)

| # | Module | Responsibility | Key Dependencies |
|---|---|---|---|
| 1 | `IdentityModule` | Register, login, logout, refresh rotation, forgot/reset password, session revocation, CSRF validation | `UsersModule`, `Prisma`, `Redis` |
| 2 | `UsersModule` | User profiles, handle uniqueness, avatar assignment, account deletion | `Prisma`, `AssetsModule` |
| 3 | `ProjectsModule` | Project CRUD, slug, reading direction, templates, soft delete, storage quota accounting | `MembershipModule`, `AuthorizationModule`, `AiPolicyModule`, `AuditModule` |
| 4 | `MembershipModule` | Project members, invitations (create/accept/decline/revoke/expire), role changes, immediate socket revocation signal | `AuthorizationModule`, `NotificationsModule`, `AuditModule`, `Redis` |
| 5 | `AuthorizationModule` | `ProjectMembershipGuard`, `PermissionsGuard`, RBAC matrix evaluation, resource ownership helper | `Prisma`, `Redis` (short-TTL cache w/ explicit invalidation) |
| 6 | `UniverseModule` | Worlds, locations, lore entries, timelines, timeline events | `AuthorizationModule`, `AuditModule` |
| 7 | `CharacterModule` | Character profiles, structured relationships, character visual references | `AuthorizationModule`, `AssetsModule` |
| 8 | `StoryModule` | Story arcs, reordering, hierarchical story tree query, narrative memory hooks | `AuthorizationModule`, `ChapterModule` |
| 9 | `ChapterModule` | Chapter CRUD, status workflow, immutable `document_versions` snapshots & restore | `AuthorizationModule`, `AuditModule` |
| 10 | `SceneModule` | Scene CRUD, `dialogue_lines`, scene↔character & scene↔location links, autosave metadata | `AuthorizationModule`, `ChapterModule` |
| 11 | `CollaborationModule` | Socket.IO `/collab` gateway, Yjs CRDT sync & compaction, presence (Redis), comment threads & replies | `AuthorizationModule`, `Redis`, `Prisma`, `NotificationsModule` |
| 12 | `AiPolicyModule` | Authoritative evaluation of `CREATOR` / `AI_ASSISTANCE` / `LIMITED_AI` + 9 capabilities; mode transitions + job cancellation + auditing | `AuthorizationModule`, `AuditModule`, `JobsModule` |
| 13 | `AiGenerationModule` | AI request validation, idempotency, context assembly, FastAPI client w/ circuit breaker, `generation_results` approval/rejection | `AiPolicyModule`, `JobsModule`, `StoryModule`, `CharacterModule`, `AssetsModule`, `AuditModule` |
| 14 | `AssetModule` | Upload validation (extension + magic-byte MIME + size + quota), `StorageProvider` (`MinIO` / `local`), thumbnails (`sharp`), signed/authenticated downloads | `AuthorizationModule`, `StorageService` |
| 15 | `PublishingModule` | Manga pages, structured panels & speech bubbles (`PUT /pages/:id/composition`), async PNG/PDF/metadata exports | `AuthorizationModule`, `AssetModule`, `JobsModule` |
| 16 | `NotificationModule` | Persistent inbox notifications, unread counts, real-time Socket.IO push | `Prisma`, `CollaborationModule` |
| 17 | `AuditModule` | Append-only `activity_logs` (user-facing feed) and `audit_logs` (security/policy/mode changes) | `Prisma` |
| 18 | `JobsModule` | Transactional Outbox relay, BullMQ queues (`story-ai`, `image-gen`, `analysis`, `export`), lease heartbeats, stale-job sweep, DLQ retry | `Prisma`, `Redis`, `BullMQ` |

---

## 2. Controlled Dependency Flow (Zero Circular Dependencies)

```mermaid
flowchart BT
  Infra["Infrastructure Layer\n(PrismaService, RedisService, StorageService, Logger, Telemetry, Common Guards)"]
  Auth["Identity & Users"]
  Authz["Authorization & Audit"]
  Jobs["Jobs & Outbox"]
  Proj["Projects & Membership"]
  Domain["Universe / Character / Story / Chapter / Scene / Assets"]
  Policy["AiPolicyModule"]
  AI["AiGenerationModule"]
  Pub["PublishingModule"]
  Collab["CollaborationModule & NotificationModule"]

  Infra --> Auth
  Infra --> Authz
  Infra --> Jobs
  Auth --> Proj
  Authz --> Proj
  Proj --> Domain
  Authz --> Domain
  Proj --> Policy
  Jobs --> Policy
  Domain --> AI
  Policy --> AI
  Jobs --> AI
  Domain --> Pub
  Jobs --> Pub
  Domain --> Collab
  Authz --> Collab
```

---

## 3. Request Processing Pipeline

Every HTTP request passes through a predictable, auditable NestJS lifecycle:

1. **RequestId Middleware** — Attaches/propagates `X-Request-Id` and opens trace span.
2. **Security Middleware** — `helmet`, strict CORS, cookie parser, CSRF double-submit check on mutating requests.
3. **ThrottlerGuard** — Redis-backed rate limiting (strict tiers for `/auth/*` and `/ai/*`).
4. **JwtAuthGuard** — Verifies `HttpOnly` access token & active session status.
5. **ProjectMembershipGuard** — Resolves `projectId` (from route param or parent resource lookup!) and verifies active non-removed `project_members` row.
6. **PermissionsGuard** — Evaluates `@RequirePermission('...')` against cached role permissions.
7. **AiPolicyGuard** — Only on AI routes; reads authoritative `ai_policies` + `manga_projects.creation_mode` from PostgreSQL and checks `@RequireAiCapability(...)`.
8. **ZodValidationPipe** — Strictly strips unknown fields and validates DTO payload.
9. **Controller → Service → Prisma Transaction** — Enforces optimistic lock `version` and `project_id` scoping.
10. **Logging & Exception Interceptors** — Structured JSON log + canonical error envelope (`{ error: { code, message, details, requestId } }`).

---

## 4. RBAC Permission Matrix (Default 6 Roles)

| Permission Key | Owner | Admin | Writer | Illustrator | Editor | Viewer |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `project.read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `project.update` | ✓ | ✓ | — | — | — | — |
| `project.delete` | ✓ | — | — | — | — | — |
| `project.policy.update` *(creation mode / AI caps)* | ✓ | — *(optional delegate)* | — | — | — | — |
| `project.audit.read` | ✓ | ✓ | — | — | — | — |
| `member.invite` / `member.remove` | ✓ | ✓ | — | — | — | — |
| `member.role.update` | ✓ | ✓ *(non-Owner)* | — | — | — | — |
| `world.write` / `location.write` / `lore.write` | ✓ | ✓ | ✓ | — | — | — |
| `character.write` | ✓ | ✓ | ✓ | ✓ *(visual fields)* | — | — |
| `story.write` *(arcs, chapters, scenes, dialogue)* | ✓ | ✓ | ✓ | — | — | — |
| `story.approve` / `chapter.publish` | ✓ | ✓ | — | — | ✓ | — |
| `asset.upload` / `asset.delete` | ✓ | ✓ | ✓ *(refs)* | ✓ | — | — |
| `page.compose` *(Manga Composer)* | ✓ | ✓ | — | ✓ | — | — |
| `comment.create` / `comment.resolve` | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `ai.story.invoke` | ✓ | ✓ | ✓ | — | — | — |
| `ai.visual.invoke` | ✓ | ✓ | — | ✓ | — | — |
| `ai.analysis.invoke` | ✓ | ✓ | ✓ | — | ✓ | — |
| `ai.result.approve` | ✓ | ✓ | ✓ *(story)* | ✓ *(visual)* | ✓ | — |
| `export.create` | ✓ | ✓ | — | ✓ | ✓ | — |

> **Ownership Safeguard:** A project must always have at least one `Owner`. Admins cannot promote/demote/remove an `Owner`. Ownership transfer requires an explicit Owner action.

---

## 5. Independent Python AI Service (`services/ai-engine`)

Runs completely separate from `apps/api` and communicates solely over authenticated internal HTTP (`X-Internal-Service-Token` verified via constant-time comparison):

- **FastAPI routers**: `/internal/v1/health`, `/story/generate`, `/story/analyze`, `/character/generate`, `/scene/generate`, `/dialogue/suggest`, `/panel/prompt`, `/image/generate`, `/embeddings/generate`.
- **Provider Abstraction**:
  - `LLMProvider` interface → `OllamaProvider` (Qwen / open-weight instruction models) + pluggable future API adapters.
  - `ImageProvider` interface → `ComfyUIProvider` (SD 1.5 manga checkpoints, IP-Adapter/ControlNet reference workflows, ESRGAN upscaling) + `DisabledProvider` (cleanly reports unavailable when no GPU/ComfyUI is running).
- **Structured Validation**: Every LLM response is validated through strict **Pydantic v2** schemas before returning to NestJS; malformed outputs fail with structured validation codes and never silently enter canonical tables.
- **Zero Direct DB Writes**: FastAPI returns validated artifacts/JSON/image metadata to NestJS workers; only `apps/api` persists to PostgreSQL and MinIO.
