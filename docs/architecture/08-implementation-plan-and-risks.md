# 08 — VERSE Phase-Wise Implementation Plan & Risk Register

> **GitHub Remote:** `https://github.com/Aurialedge/Verse.git`  
> **Workflow:** Commit and push cleanly after each phase (with strict `.gitignore` & secret scan)  
> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. Phase Dependency Graph

```mermaid
flowchart LR
  P0["Phase 0\nArchitecture & Docs"] --> P1["Phase 1\nFrontend Foundation"]
  P1 --> P2["Phase 2\nCore Application\n(NestJS + DB + Studios)"]
  P2 --> P3["Phase 3\nReal-Time Collaboration\n(Yjs + Socket.IO + RBAC)"]
  P2 --> P4["Phase 4\nAI Policy & Story AI\n(FastAPI + BullMQ + Outbox)"]
  P3 --> P5["Phase 5\nVisual Studio &\nManga Composer"]
  P4 --> P5
  P5 --> P6["Phase 6\nProduction Engineering\n(E2E, Security, Docker, OTel, CI)"]
```

---

## 2. Detailed Phase Plan

### Phase 0 — Project Analysis & Architecture *(Current — Complete, Awaiting Approval)*
- **Deliverables**: All 8 architecture/design/DB/API/repo/plan documents under `docs/`.
- **Gate**: User approval to begin Phase 1.

### Phase 1 — Frontend Foundation
- **Goal**: Establish the monorepo (`git init`, `.gitignore`, `.env.example`, npm workspaces, `packages/shared-types`) and deliver a stunning, responsive, dark-first + light-theme Next.js creative studio foundation.
- **Deliverables**:
  - Design system tokens (`globals.css`), fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`, `Noto Sans JP`), Framer Motion config, shadcn/ui primitives & core VERSE components (`VerseLogo`, `CreationModeBadge`, `AiCapabilityMatrix`, `WorkspaceShell`, `CommandPalette`, `ThemeToggle`, `MangaCoverCard`, etc.).
  - Landing Page (`/`) with interactive 3-mode showcase & manga visual storytelling.
  - Auth screens (`/login`, `/signup`, `/forgot-password`, `/reset-password`) & `/onboarding`.
  - Creative Dashboard (`/dashboard`) w/ search, filters, templates, pending invites, activity feed.
  - Project Creation Wizard (`/projects/new`) w/ 3 creation modes + 9 AI capability controls + initial universe seed.
  - Persistent Project Workspace shell & Overview (`/projects/[id]`).
  - Typed API repository layer (`apps/web/lib/api/`) clearly marked as local preview state until Phase 2 backend connects.
- **Verification**: `npm run build` + typecheck + live browser inspection across desktop/tablet/mobile & dark/light themes.
- **Git Commit**: `feat(phase-1): frontend foundation, design system, and studio shell` → push to `Aurialedge/Verse`.

### Phase 2 — Core Application (Full-Stack)
- **Goal**: Stand up the real NestJS modular monolith (`apps/api`), PostgreSQL + Prisma normalized schema, auth/RBAC, and wire core studios end-to-end.
- **Deliverables**:
  - Prisma schema & initial migrations (Identity, Projects, RBAC, Universe, Characters, Story, Assets, Audit) + seed script (6 roles & permissions).
  - Auth endpoints (cookies + refresh rotation + CSRF + rate limit) & project RBAC guards.
  - Story Studio (`/projects/[id]/story`) w/ TipTap rich editor, Arc→Chapter→Scene tree, structured dialogue blocks, `@character` refs, autosave, version history.
  - Character Studio (`/projects/[id]/characters`) w/ full profiles, relationships, reference gallery.
  - World Building (`/projects/[id]/world`) & Locations (`/projects/[id]/locations`).
  - Assets Library (`/projects/[id]/assets`) w/ upload validation & local/MinIO `StorageProvider`.
  - Project Settings (`/projects/[id]/settings`) w/ audited Creation Mode & AI Policy toggles.
- **Verification**: Unit + integration tests (Auth, RBAC, cross-project isolation, Creation Mode guard, optimistic locking `409`), live full-stack CRUD smoke test.
- **Git Commit**: `feat(phase-2): core NestJS API, Prisma schema, and studio modules` → push to `Aurialedge/Verse`.

### Phase 3 — Real-Time Collaboration
- **Goal**: Production-grade multi-user collaboration with Yjs CRDTs, live presence, review threads, and safe role revocation.
- **Deliverables**:
  - Socket.IO `/collab` gateway w/ cookie auth, Redis adapter, immediate socket revocation on member removal/downgrade.
  - Yjs CRDT sync (`document_updates` + periodic `document_snapshots` compaction) wired into TipTap.
  - Live presence avatar stack & collaborator carets in Story Studio.
  - Invitations (create, accept, decline, revoke, expiry), role updates, anchored comment/review threads, notifications inbox, Collaboration Studio UI (`/projects/[id]/collaboration`).
- **Verification**: Concurrent two-client edit test, reconnect/offline merge test, role downgrade / member removal revocation test.
- **Git Commit**: `feat(phase-3): real-time Yjs collaboration, presence, and RBAC review threads` → push to `Aurialedge/Verse`.

### Phase 4 — AI Features & Policy Engine
- **Goal**: Three-mode AI architecture with independent Python FastAPI service, BullMQ + Transactional Outbox, and human-in-the-loop approval.
- **Deliverables**:
  - `services/ai-engine` FastAPI service (Ollama LLM adapter, Pydantic v2 validation, hierarchical narrative memory, service-token auth, health endpoint).
  - NestJS `AiPolicyModule` + `AiGenerationModule` + `JobsModule` (Outbox relay, BullMQ workers, `Idempotency-Key`, retries w/ backoff, lease recovery, DLQ, circuit breaker).
  - Story AI panel, character/dialogue suggestions, plot & continuity analysis, **Approval Diff Drawer** (never auto-overwrites canon), generation history, AI-offline graceful banner.
- **Verification**: Backend policy tests (`CREATOR` returns 403 on every AI endpoint; `LIMITED_AI` blocks disabled caps; mode switch cancels queued jobs), AI-offline degradation test, Pytest suite.
- **Git Commit**: `feat(phase-4): AI policy gateway, FastAPI service, outbox jobs, and approval workflow` → push to `Aurialedge/Verse`.

### Phase 5 — Visual Studio & Manga Composer
- **Goal**: Deliver the signature visual illustration and React Konva manga page composition experience plus chapter preview & export.
- **Deliverables**:
  - ComfyUI `ImageProvider` adapter in FastAPI (w/ character reference conditioning & graceful unavailable state).
  - Visual Studio (`/projects/[id]/visual-studio`): reference picker, prompt editor, settings, variations grid, side-by-side comparison, Approve/Reject → Assets.
  - Manga Composer (`/projects/[id]/pages`): React Konva canvas, panel layout templates, drag/drop artwork, resize/reorder, image crop/pan, editable speech/thought/shout/narration bubbles, SFX, undo/redo, zoom/pan, keyboard shortcuts, structured persistence (`PUT /pages/:id/composition`).
  - Chapter Preview Reader & async PNG/PDF/JSON Export worker (`publishing_exports`).
- **Verification**: Interactive canvas verification (drag, resize, crop, speech bubble, undo/redo, save & reload fidelity), PNG/PDF export check.
- **Git Commit**: `feat(phase-5): Visual Studio, React Konva Manga Composer, and publishing export` → push to `Aurialedge/Verse`.

### Phase 6 — Production Engineering
- **Goal**: Harden, observe, test, and containerize VERSE for reliable deployment.
- **Deliverables**:
  - Playwright E2E suite (register, create project, mode enforcement, story edit, collab invite, approval workflow, composer export).
  - Security audit pass (CSRF, CORS, helmet, rate limits, magic-byte upload check, secret scan).
  - `docker-compose.yml` (Postgres+pgvector, Redis, MinIO, API, AI, Prometheus, Grafana), OpenTelemetry tracing, Grafana dashboards.
  - GitHub Actions CI (`.github/workflows/ci.yml`), updated `README.md`, deployment & operations guide.
- **Verification**: Full lint, typecheck, unit, integration, E2E, production build, and Docker Compose config validation.
- **Git Commit**: `feat(phase-6): production hardening, observability, Docker, and CI` → push to `Aurialedge/Verse`.

---

## 3. Master Architectural Risk & Decision Summary

| Risk / Decision | Impact | Recommendation |
|---|---|---|
| **Python / GPU availability on dev machine** | Phase 4–5 | Python returned Access Denied in sandbox; verify local venv before Phase 4. Keep ComfyUI/Ollama optional via pluggable adapters & circuit breaker. |
| **GitHub Authentication on push** | End of Phase 1+ | Pushing to `https://github.com/Aurialedge/Verse.git` requires valid git credentials/PAT/GH CLI outside sandbox; ask user to confirm push auth when committing Phase 1. |
| **Secret leakage risk** | Critical | Strict `.gitignore` committed first, `.env.example` only with fake placeholders, `git diff --cached` audit before every commit. |
| **No `pnpm` installed** | Phase 1 | Use **npm workspaces** (`npm 10.9.3` already installed). |
| **Cross-project security bugs** | Critical | Centralize `project_id` scoping + automated negative authorization tests for every module. |
| **AI canonical overwrite risk** | Critical | Hard schema separation (`generation_results` vs. canonical tables) + explicit approval transaction. |
| **Yjs update table growth** | Medium | Snapshot compaction worker + bounded delta retention. |
| **Canvas performance with large PNGs** | Medium | Generate WebP/JPEG thumbnails on upload via `sharp` for rail/gallery previews; load full res on active page/export. |

---

## 4. Open Approvals Requested Before Starting Phase 1

1. Confirm **npm workspaces** (instead of `pnpm`).
2. Confirm **dark-first charcoal + electric violet/indigo** palette and font pairing (`Space Grotesk` + `Inter` + `JetBrains Mono` + `Noto Sans JP`).
3. Confirm Phase 1 starts with the **Next.js Frontend Foundation** using a typed local-preview API layer, followed immediately by the real NestJS + PostgreSQL backend in Phase 2.
4. Confirm you want me to commit & push to `https://github.com/Aurialedge/Verse.git` after each completed phase (starting with Phase 1).
