# 06 — VERSE API Contract Plan

> **Base Path:** `/api/v1`  
> **Real-Time Namespace:** Socket.IO `/collab`  
> **Internal AI Engine:** `/internal/v1` (not exposed publicly)  
> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. Global Conventions

### Response Envelope
- **Single resource**: `{ "data": { ... }, "meta": { "requestId": "..." } }`
- **Cursor-paginated list**: `{ "data": [...], "meta": { "nextCursor": "...", "hasMore": true, "total": 42, "requestId": "..." } }`
- **Async job accepted (`202`)**: `{ "data": { "jobId": "...", "status": "QUEUED", "idempotencyKey": "..." }, "meta": { "requestId": "..." } }`
- **Error envelope**:
  ```json
  {
    "error": {
      "code": "AI_CAPABILITY_DISABLED",
      "message": "Panel generation is disabled under this project's Limited AI policy.",
      "details": { "capability": "PANEL_GENERATION", "mode": "LIMITED_AI" },
      "requestId": "req_01J..."
    }
  }
  ```

### Standard Headers
- `X-Request-Id` — Correlation ID echoed on every response
- `X-CSRF-Token` — Required on mutating cookie-authenticated requests
- `Idempotency-Key` — Required on AI generation & export `POST` requests (prevents duplicate jobs)
- `If-Match` / body `version` — Optimistic concurrency check on mutable entities (`409 VERSION_CONFLICT` if stale)

### Canonical Error Codes
`UNAUTHORIZED`, `SESSION_EXPIRED`, `FORBIDDEN`, `NOT_PROJECT_MEMBER`, `INSUFFICIENT_PERMISSION`, `AI_DISABLED_IN_CREATOR_MODE`, `AI_CAPABILITY_DISABLED`, `AI_SERVICE_UNAVAILABLE`, `VERSION_CONFLICT`, `VALIDATION_ERROR`, `RATE_LIMITED`, `QUOTA_EXCEEDED`, `INVALID_FILE_TYPE`, `NOT_FOUND`, `INVITATION_EXPIRED`, `JOB_ALREADY_CANCELLED`.

---

## 2. REST API Endpoints (`/api/v1`)

### Health & System
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness check |
| `GET` | `/health/ready` | Public | DB, Redis, Storage & AI circuit-breaker status |

### Authentication & Identity
| Method | Endpoint | Auth | Body / Query | Response |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public | `{ email, password, displayName }` | `201` User + session cookies |
| `POST` | `/auth/login` | Public | `{ email, password, rememberMe? }` | `200` User + session cookies |
| `POST` | `/auth/logout` | Session | — | `200` Revokes session & clears cookies |
| `POST` | `/auth/refresh` | Refresh Cookie | — | `200` Rotates refresh + new access cookie |
| `POST` | `/auth/forgot-password` | Public | `{ email }` | `202` Always generic success (prevents enumeration) |
| `POST` | `/auth/reset-password` | Public | `{ token, newPassword }` | `200` |
| `GET` | `/auth/me` | Session | — | `200` Current user + profile |
| `PATCH` | `/users/me/profile` | Session | `{ displayName, handle, bio, primaryCraft, preferredTheme, defaultCreationMode }` | `200` Updated profile |
| `GET` | `/users/me/sessions` | Session | — | `200` Active sessions |
| `DELETE` | `/users/me/sessions/:id` | Session | — | `204` Revoke session |
| `DELETE` | `/users/me` | Session | `{ confirmPassword }` | `204` Soft-delete account |

### Projects & AI Policy
| Method | Endpoint | Permission | Notes |
|---|---|---|---|
| `GET` | `/projects` | Session | Filters: `search`, `mode`, `genre`, `role`, `sort`, `cursor` |
| `POST` | `/projects` | Session | `{ title, description, genre, readingDirection, creationMode, aiCapabilities?, worldName?, templateKey? }` → `201` |
| `GET` | `/projects/:id` | `project.read` | Includes `creationMode`, `aiPolicy`, caller role, compact counts |
| `PATCH` | `/projects/:id` | `project.update` | Optimistic lock `version` |
| `DELETE` | `/projects/:id` | `project.delete` | Soft delete; requires `{ confirmTitle }` |
| `GET` | `/projects/:id/ai-policy` | `project.read` | Mode + all 9 capabilities + AI health |
| `PATCH` | `/projects/:id/ai-policy` | `project.policy.update` | Audited transition; cancels disallowed pending jobs |
| `GET` | `/projects/:id/activity` | `project.read` | Paginated creator-facing activity feed |
| `GET` | `/projects/:id/audit` | `project.audit.read` | Immutable security/mode/role audit trail |

### Membership, Invitations & Collaboration
| Method | Endpoint | Permission | Notes |
|---|---|---|---|
| `GET` | `/projects/:id/members` | `project.read` | Active members + roles |
| `POST` | `/projects/:id/invitations` | `member.invite` | `{ email, roleKey }` → `201` |
| `GET` | `/projects/:id/invitations` | `member.invite` | Pending/expired invites |
| `DELETE` | `/projects/:id/invitations/:inviteId` | `member.invite` | Revoke invite |
| `GET` | `/invitations/pending` | Session | Current user's pending invites |
| `POST` | `/invitations/:token/accept` | Session | Verifies email match + expiry |
| `POST` | `/invitations/:token/decline` | Session | Marks declined |
| `PATCH` | `/projects/:id/members/:userId` | `member.role.update` | Audited; enforces ≥1 Owner |
| `DELETE` | `/projects/:id/members/:userId` | `member.remove` | Revokes live Socket.IO session immediately |
| `GET` | `/projects/:id/comments` | `project.read` | Filter `targetType`, `targetId`, `status` |
| `POST` | `/projects/:id/comments` | `comment.create` | Creates thread or reply |
| `PATCH` | `/comments/:id` | Author / `comment.resolve` | Edit body or resolve/reopen thread |
| `GET` | `/notifications` | Session | Cursor-paginated inbox |
| `PATCH` | `/notifications/:id/read` | Session | Mark single or `read-all` |

### Universe (Worlds, Characters, Locations, Lore, Timelines)
| Method | Endpoint | Permission |
|---|---|---|
| `GET / PATCH` | `/projects/:id/world` | `project.read` / `world.write` |
| `GET / POST` | `/projects/:id/characters` | `project.read` / `character.write` |
| `GET / PATCH / DELETE` | `/characters/:id` | `project.read` / `character.write` |
| `POST / DELETE` | `/characters/:id/relationships` | `character.write` |
| `POST / DELETE` | `/characters/:id/references` | `character.write` / `asset.upload` |
| `GET / POST` | `/projects/:id/locations` | `project.read` / `location.write` |
| `PATCH / DELETE` | `/locations/:id` | `location.write` |
| `GET / POST` | `/projects/:id/lore` | `project.read` / `lore.write` |
| `PATCH / DELETE` | `/lore/:id` | `lore.write` |
| `GET / POST` | `/projects/:id/timelines` | `project.read` / `world.write` |
| `POST / PATCH / DELETE` | `/timelines/:id/events` | `world.write` |

### Story Studio (Arcs, Chapters, Scenes, Dialogue, Versions)
| Method | Endpoint | Permission |
|---|---|---|
| `GET` | `/projects/:id/story/tree` | `project.read` |
| `POST` | `/projects/:id/arcs` | `story.write` |
| `PATCH / DELETE` | `/arcs/:id` | `story.write` |
| `POST` | `/arcs/:id/chapters` | `story.write` |
| `GET / PATCH / DELETE` | `/chapters/:id` | `project.read` / `story.write` |
| `POST` | `/chapters/:id/scenes` | `story.write` |
| `GET / PATCH / DELETE` | `/scenes/:id` | `project.read` / `story.write` |
| `GET / POST` | `/scenes/:id/dialogues` | `project.read` / `story.write` |
| `PATCH / DELETE` | `/dialogues/:id` | `story.write` |
| `GET` | `/chapters/:id/versions` | `project.read` |
| `POST` | `/chapters/:id/versions/:versionId/restore` | `story.write` |

### AI & Asynchronous Generations
All routes enforce `AiPolicyGuard` + `Idempotency-Key` and return `202 Accepted` with `jobId`.

| Method | Endpoint | Capability | Permission |
|---|---|---|---|
| `POST` | `/projects/:id/ai/story/generate` | `STORY_GENERATION` | `ai.story.invoke` |
| `POST` | `/projects/:id/ai/character/generate` | `CHARACTER_GENERATION` | `ai.story.invoke` |
| `POST` | `/projects/:id/ai/dialogue/suggest` | `DIALOGUE_ASSISTANCE` / `GRAMMAR_ASSISTANCE` | `ai.story.invoke` |
| `POST` | `/projects/:id/ai/plot/analyze` | `PLOT_ANALYSIS` / `CONTINUITY_CHECKS` | `ai.analysis.invoke` |
| `POST` | `/projects/:id/generations` | Dynamic (`CHARACTER_IMAGE_GENERATION` / `BACKGROUND_GENERATION` / `PANEL_GENERATION`) | `ai.visual.invoke` |
| `GET` | `/projects/:id/generations` | — | `project.read` |
| `GET` | `/generations/:id` | — | `project.read` |
| `POST` | `/generations/:id/cancel` | — | Requester / Admin / Owner |
| `POST` | `/generations/:id/approve` | — | `ai.result.approve` (explicit human commit) |
| `POST` | `/generations/:id/reject` | — | `ai.result.approve` |

### Assets, Manga Composer & Publishing
| Method | Endpoint | Permission | Notes |
|---|---|---|---|
| `GET` | `/projects/:id/assets` | `project.read` | Filter `kind`, `tag`, `search` |
| `POST` | `/projects/:id/assets` | `asset.upload` | Multipart upload; MIME magic bytes + quota check |
| `GET` | `/assets/:id/download` | `project.read` | Streams or redirects to short-lived signed URL |
| `PATCH / DELETE` | `/assets/:id` | `asset.upload` | Rename, tag, soft delete |
| `GET / POST` | `/projects/:id/pages` *(or `/chapters/:id/pages`)* | `project.read` / `page.compose` | List or create manga page |
| `GET / PATCH / DELETE` | `/pages/:id` | `project.read` / `page.compose` | Page metadata & layout template |
| `PUT` | `/pages/:id/composition` | `page.compose` | Atomic structured save of `panels` + `speech_bubbles` + `version` check |
| `POST` | `/chapters/:id/export` | `export.create` | Async `PNG_ZIP`, `PDF`, or `METADATA_JSON` (`202`) |
| `GET` | `/exports/:id` | `project.read` | Job status |
| `GET` | `/exports/:id/download` | `project.read` | Authorized download |

---

## 3. Real-Time Socket.IO Contract (`/collab`)

| Direction | Event | Payload | Purpose |
|---|---|---|---|
| C → S | `project:join` | `{ projectId }` | Auth & join project presence room |
| S → C | `presence:state` | `{ members: [{ userId, name, color, activeDocId }] }` | Broadcast live collaborator roster |
| C → S | `doc:subscribe` | `{ sceneId }` | Subscribe to collaborative Yjs document |
| C ↔ S | `yjs:sync-step-1` / `2` | `{ sceneId, stateVector / update }` | Initial CRDT catch-up |
| C ↔ S | `yjs:update` | `{ sceneId, updateBytes }` | Live CRDT delta (write permission checked) |
| C ↔ S | `cursor:move` | `{ sceneId, awarenessState }` | Caret & selection presence |
| S → C | `job:status` | `{ jobId, status, progress?, errorCode? }` | Live AI/Export job updates |
| S → C | `policy:updated` | `{ projectId, creationMode, capabilities }` | Instant mode badge sync across team |
| S → C | `comment:created` | `{ threadId, targetType, targetId }` | Live review notification |
| S → C | `auth:revoked` | `{ projectId, reason }` | Immediate disconnect on member removal |

---

## 4. Internal Python AI Engine (`/internal/v1`)

Authenticated exclusively via `X-Internal-Service-Token` (network-isolated in Docker Compose):
- `GET /internal/v1/health` — Reports Ollama, ComfyUI, and embedding readiness
- `POST /internal/v1/story/generate`
- `POST /internal/v1/story/analyze`
- `POST /internal/v1/character/generate`
- `POST /internal/v1/scene/generate`
- `POST /internal/v1/dialogue/suggest`
- `POST /internal/v1/panel/prompt`
- `POST /internal/v1/image/generate`
- `POST /internal/v1/embeddings/generate`
