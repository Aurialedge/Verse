# VERSE Implemented Core Backend API Reference (`/api/v1`)

> **Service:** `apps/api` (NestJS 11 + Prisma 6 + PostgreSQL 16/pgvector + Redis 7)  
> **Default Base URL:** `http://localhost:4000/api/v1`

---

## 1. Response & Error Envelopes

### Success
```json
{
  "data": { ... },
  "meta": { "requestId": "req_a1b2c3d4e5f6" }
}
```

### Error
```json
{
  "error": {
    "code": "AI_DISABLED_IN_CREATOR_MODE",
    "message": "All AI creative operations are strictly disabled under Creator Mode.",
    "details": { "capability": "PANEL_GENERATION", "mode": "CREATOR" },
    "requestId": "req_a1b2c3d4e5f6"
  }
}
```

### Canonical Error Codes
`UNAUTHORIZED`, `INVALID_CREDENTIALS`, `SESSION_EXPIRED`, `CSRF_INVALID`, `FORBIDDEN`, `NOT_PROJECT_MEMBER`, `INSUFFICIENT_PERMISSION`, `AI_DISABLED_IN_CREATOR_MODE`, `AI_CAPABILITY_DISABLED`, `AI_SERVICE_UNAVAILABLE`, `VERSION_CONFLICT`, `VALIDATION_ERROR`, `CONFLICT`, `RATE_LIMITED`, `NOT_FOUND`, `INVITATION_EXPIRED`, `INVITATION_INVALID`, `OWNER_CONSTRAINT_VIOLATION`, `INTERNAL_ERROR`.

---

## 2. Authentication, Cookies & CSRF

- **Cookies issued on `/auth/register`, `/auth/login`, `/auth/refresh`**:
  - `verse_access_token` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 15m default)
  - `verse_refresh_token` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 7d or 30d with `rememberMe`) — SHA-256 hash stored in `sessions`; rotated on every refresh with **reuse detection** that revokes all user sessions on replay.
  - `verse_csrf_token` (readable by frontend JS, double-submit pattern)
- **CSRF Rule**: Every mutating request (`POST`, `PATCH`, `PUT`, `DELETE`) authenticated by cookie must send header `X-CSRF-Token` matching `verse_csrf_token`.
- **Rate Limiting**: Global 120 req/min; stricter limits on `/auth/register` (15/min), `/auth/login` (20/min), `/auth/forgot-password` (8/min).

---

## 3. Endpoints

### Health
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Process liveness probe |
| `GET` | `/health/ready` | Public | Checks PostgreSQL & Redis connectivity |

### Identity & Sessions
| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public | `{ email, password, displayName }` | Creates user + profile + active session |
| `POST` | `/auth/login` | Public | `{ email, password, rememberMe? }` | Verifies bcrypt hash + issues cookies |
| `POST` | `/auth/refresh` | Refresh Cookie | — | Rotates refresh token; detects replay attacks |
| `POST` | `/auth/logout` | Session + CSRF | — | Revokes current session & clears cookies |
| `GET` | `/auth/me` | Session | — | Returns current authenticated user profile |
| `POST` | `/auth/forgot-password` | Public | `{ email }` | Stores hashed 1h reset token (generic `202`) |
| `POST` | `/auth/reset-password` | Public | `{ token, newPassword }` | Resets password & revokes all sessions |
| `PATCH` | `/users/me/profile` | Session + CSRF | `{ displayName?, handle?, bio?, primaryCraft?, preferredTheme?, defaultCreationMode?, onboardingCompleted? }` | Updates creator profile |
| `GET` | `/users/me/sessions` | Session | — | Lists active sessions for current user |
| `DELETE` | `/users/me/sessions/:id` | Session + CSRF | — | Revokes a specific session |

### Projects & AI Policy (Strict Tenant/Project Isolation)
Every `/projects/:projectId/*` route runs `JwtAuthGuard → ProjectMembershipGuard → PermissionsGuard`. Non-members receive `403 NOT_PROJECT_MEMBER`.

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/projects` | Session | Lists only projects where caller is an active member (`search`, `mode`, `genre` filters) |
| `POST` | `/projects` | Session + CSRF | Atomically creates project, `ai_policies`, `worlds`, `OWNER` membership, and audit log |
| `GET` | `/projects/:projectId` | `project.read` | Project detail + caller role + permissions + capabilities + version |
| `PATCH` | `/projects/:projectId` | `project.update` | Updates metadata with optimistic locking (`expectedVersion` → `409 VERSION_CONFLICT`) |
| `DELETE` | `/projects/:projectId` | `project.delete` | Soft delete requiring `{ confirmTitle }` exact match |
| `GET` | `/projects/:projectId/ai-policy` | `project.read` | Current creation mode + 9 capability flags + version |
| `PATCH` | `/projects/:projectId/ai-policy` | `project.policy.update` | Audited mode/capability transition; cancels `PENDING`/`QUEUED` & flags `PROCESSING` jobs |
| `GET` | `/projects/:projectId/activity` | `project.read` | Creator-facing activity feed |
| `GET` | `/projects/:projectId/audit` | `project.audit.read` | Immutable security, role & policy audit trail |

### Memberships & Invitations
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/projects/:projectId/members` | `project.read` | Lists active project members + roles |
| `PATCH` | `/projects/:projectId/members/:userId` | `member.role.update` | Changes role; enforces Owner-only safeguards & ≥1 Owner |
| `DELETE` | `/projects/:projectId/members/:userId` | `member.remove` | Soft-removes member & invalidates authz cache |
| `POST` | `/projects/:projectId/invitations` | `member.invite` | Issues hashed expiring invite token (`inviteToken` returned once) |
| `GET` | `/projects/:projectId/invitations` | `member.invite` | Lists project invitations |
| `DELETE` | `/projects/:projectId/invitations/:inviteId` | `member.invite` | Revokes pending invitation |
| `GET` | `/invitations/pending` | Session | Current user's unexpired pending invitations |
| `POST` | `/invitations/:token/accept` | Session + CSRF | Verifies expiry & email match; adds member atomically |
| `POST` | `/invitations/:token/decline` | Session + CSRF | Declines invitation |

### Universe & World Building (Phase 2B)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/projects/:projectId/world` | `project.read` | Returns (or lazily initializes) the project World Bible |
| `PATCH` | `/projects/:projectId/world` | `world.write` | Updates premise, history, rules, power systems, factions (`expectedVersion` → `409`) |
| `GET` | `/projects/:projectId/lore` | `project.read` | Lists non-deleted lore entries |
| `POST` | `/projects/:projectId/lore` | `world.write` | Creates categorized lore entry (`HISTORY`, `FACTION`, `ARTIFACT`, `RULE`, `CULTURE`, `MYTH`) |
| `DELETE` | `/projects/:projectId/lore/:loreId` | `world.write` | Soft-deletes lore entry (project-isolated) |
| `GET` | `/projects/:projectId/timelines` | `project.read` | Lists timelines with ordered events |
| `POST` | `/projects/:projectId/timelines` | `world.write` | Creates a chronology timeline |
| `POST` | `/projects/:projectId/timelines/:timelineId/events` | `world.write` | Appends event to a timeline |
| `GET` | `/projects/:projectId/locations` | `project.read` | Lists non-deleted locations |
| `POST` | `/projects/:projectId/locations` | `world.write` | Registers a location sheet |
| `PATCH` | `/projects/:projectId/locations/:locationId` | `world.write` | Updates location (optional `expectedVersion`) |
| `DELETE` | `/projects/:projectId/locations/:locationId` | `world.write` | Soft-deletes location (project-isolated) |

### Characters (Phase 2B)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/projects/:projectId/characters` | `project.read` | Lists characters and directed relationships |
| `POST` | `/projects/:projectId/characters` | `character.write` | Creates a structured settei profile |
| `PATCH` | `/projects/:projectId/characters/:characterId` | `character.write` | Updates character (`expectedVersion` → `409 VERSION_CONFLICT`) |
| `DELETE` | `/projects/:projectId/characters/:characterId` | `character.write` | Soft-deletes character |
| `POST` | `/projects/:projectId/characters/:characterId/relationships` | `character.write` | Links two characters in the same project (rejects self-links & cross-project IDs) |

### Story Studio & Version History (Phase 2B)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/projects/:projectId/story/tree` | `project.read` | Nested Arc → Chapter → Scene → Dialogue Lines hierarchy |
| `POST` | `/projects/:projectId/story/arcs` | `story.write` | Creates a story arc |
| `POST` | `/projects/:projectId/story/arcs/:arcId/chapters` | `story.write` | Creates a numbered chapter |
| `POST` | `/projects/:projectId/story/chapters/:chapterId/scenes` | `story.write` | Creates a scene with TipTap support |
| `PATCH` | `/projects/:projectId/story/scenes/:sceneId` | `story.write` | Saves prose/TipTap JSON, auto-computes word count (`expectedVersion` → `409`) |
| `POST` | `/projects/:projectId/story/scenes/:sceneId/dialogues` | `story.write` | Appends a structured dialogue line |
| `DELETE` | `/projects/:projectId/story/dialogues/:lineId` | `story.write` | Deletes a dialogue line |
| `GET` | `/projects/:projectId/story/scenes/:sceneId/versions` | `project.read` | Lists immutable scene snapshots |
| `POST` | `/projects/:projectId/story/scenes/:sceneId/versions` | `story.write` | Pins a manual labeled snapshot |
| `POST` | `/projects/:projectId/story/scenes/:sceneId/versions/:versionId/restore` | `story.write` | Restores snapshot & records an audit snapshot |

### Assets (Phase 2B)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/projects/:projectId/assets` | `project.read` | Lists non-deleted assets with download URLs & SHA-256 |
| `POST` | `/projects/:projectId/assets` | `asset.upload` | Multipart upload (`file`, `assetKind`, `tags`); magic-byte PNG/JPEG/WebP check, 12 MB max, quota enforced |
| `GET` | `/projects/:projectId/assets/:assetId/download` | `project.read` | Authenticated inline file stream (`X-Content-Type-Options: nosniff`) |
| `DELETE` | `/projects/:projectId/assets/:assetId` | `asset.delete` | Soft-deletes asset |

### Comment Threads (Phase 2B)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/projects/:projectId/comments` | `project.read` | Lists threads (`?targetType=&targetId=`) |
| `POST` | `/projects/:projectId/comments` | `comment.create` | Creates an anchored thread (`CHAPTER`, `SCENE`, `PANEL`, `ASSET`, `CHARACTER`) |
| `POST` | `/projects/:projectId/comments/:threadId/replies` | `comment.create` | Adds reply (project-isolated) |
| `PATCH` | `/projects/:projectId/comments/:threadId/status` | `comment.resolve` | Toggles thread `OPEN` / `RESOLVED` |

---

## 4. Environment Variables

| Variable | Default (Dev Only) | Required in Prod | Description |
|---|---|---|---|
| `NODE_ENV` | `development` | Yes | `development` / `test` / `production` |
| `API_PORT` | `4000` | No | NestJS HTTP port |
| `DATABASE_URL` | `postgresql://verse:...@localhost:5432/verse` | Yes | PostgreSQL connection string (with `pgvector` + `citext`) |
| `REDIS_URL` | `redis://localhost:6379` | Yes | Redis connection URL (ephemeral authz cache) |
| `JWT_ACCESS_SECRET` | dev-only placeholder | **Yes** | Signing secret (fails fast in prod if default) |
| `JWT_REFRESH_SECRET` | dev-only placeholder | **Yes** | Refresh secret (fails fast in prod if default) |
| `JWT_ACCESS_TTL_SECONDS` | `900` | No | Access cookie lifetime (15 min) |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | No | Default refresh session lifetime |
| `REFRESH_TOKEN_REMEMBER_DAYS` | `30` | No | Remember-me refresh session lifetime |
| `CORS_ORIGIN` | `http://localhost:3000` | Yes | Comma-separated allowed frontend origins |
| `COOKIE_DOMAIN` | unset | No | Optional cookie domain |
| `COOKIE_SECURE` | `false` in dev, `true` in prod | No | Sets `Secure` attribute on auth cookies |
| `LOCAL_STORAGE_DIR` | `./storage-local` | No | Local filesystem directory for Phase 2B asset uploads (ignored by git) |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api/v1` | Yes | Frontend API base URL |
