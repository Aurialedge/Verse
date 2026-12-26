# 07 — VERSE Repository Folder Structure & Secret Hygiene

> **Monorepo Manager:** npm workspaces (`Node 22.18+`, `npm 10.9+`)  
> **GitHub Remote:** `https://github.com/Aurialedge/Verse.git`  
> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. Monorepo Directory Tree

```text
s:\Projects\Verse\
├── .github/
│   └── workflows/
│       └── ci.yml                       # Lint, typecheck, unit, integration, build, Docker check
├── .env.example                         # Safe placeholder template (committed)
├── .gitignore                           # Strict exclusion of secrets, env, uploads, builds
├── docker-compose.yml                   # Postgres+pgvector, Redis, MinIO, API, AI, Prometheus, Grafana
├── package.json                         # npm workspaces root ("apps/*", "packages/*")
├── README.md                            # Project overview, setup, docs index
├── Verse PGD.md                         # Original Project Guidance Document
│
├── apps/
│   ├── web/                             # Next.js App Router frontend
│   │   ├── public/
│   │   │   └── assets/                  # Static curated sample art / icons (no secrets)
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (marketing)/         # Landing page (/)
│   │   │   │   ├── (auth)/              # /login, /signup, /forgot-password, /reset-password
│   │   │   │   ├── onboarding/          # /onboarding
│   │   │   │   ├── (studio)/            # /dashboard, /projects/new, /profile, /notifications
│   │   │   │   ├── projects/[projectId]/
│   │   │   │   │   ├── layout.tsx       # Persistent WorkspaceShell + Mode Badge
│   │   │   │   │   ├── page.tsx         # Overview
│   │   │   │   │   ├── story/           # Story Studio (TipTap + Yjs + AI Assistant)
│   │   │   │   │   ├── characters/      # Character Studio
│   │   │   │   │   ├── world/           # World Building & Timeline
│   │   │   │   │   ├── locations/       # Locations
│   │   │   │   │   ├── visual-studio/   # Visual Generation & Comparison
│   │   │   │   │   ├── pages/           # Manga Composer (React Konva)
│   │   │   │   │   ├── assets/          # Assets Library
│   │   │   │   │   ├── collaboration/   # Members, Invites, Threads, Activity
│   │   │   │   │   └── settings/        # General, Creation Mode, AI Caps, Permissions, Danger Zone
│   │   │   │   ├── globals.css          # Design system tokens (dark + light)
│   │   │   │   └── layout.tsx           # Fonts (Space Grotesk, Inter, JetBrains Mono, Noto Sans JP)
│   │   │   ├── components/
│   │   │   │   ├── ui/                  # shadcn/ui + Radix primitives
│   │   │   │   └── verse/               # VERSE domain components
│   │   │   ├── features/                # Feature modules & subcomponents
│   │   │   │   ├── landing/
│   │   │   │   ├── auth/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── story/
│   │   │   │   ├── characters/
│   │   │   │   ├── world/
│   │   │   │   ├── visual-studio/
│   │   │   │   ├── composer/
│   │   │   │   ├── assets/
│   │   │   │   ├── collaboration/
│   │   │   │   └── settings/
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   │   ├── api/                 # Typed repository layer (mock adapter Phase 1 -> REST Phase 2)
│   │   │   │   ├── utils.ts
│   │   │   │   └── constants.ts
│   │   │   └── stores/                  # Zustand stores
│   │   ├── next.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── api/                             # NestJS Core Modular Monolith (/api/v1)
│       ├── prisma/
│       │   ├── schema.prisma            # Normalized PostgreSQL schema
│       │   ├── migrations/              # Includes raw SQL for pgvector & CHECK constraints
│       │   └── seed.ts                  # Seed roles, permissions, templates (no real secrets)
│       ├── src/
│       │   ├── config/                  # Zod-validated env config
│       │   ├── common/                  # Guards, decorators, filters, interceptors, logger
│       │   ├── infrastructure/          # Prisma, Redis, Storage (MinIO/Local), BullMQ, OTel
│       │   ├── modules/                 # 18 PGD modules:
│       │   │   ├── identity/
│       │   │   ├── users/
│       │   │   ├── projects/
│       │   │   ├── membership/
│       │   │   ├── authorization/
│       │   │   ├── universe/
│       │   │   ├── characters/
│       │   │   ├── story/
│       │   │   ├── chapters/
│       │   │   ├── scenes/
│       │   │   ├── collaboration/
│       │   │   ├── ai-policy/
│       │   │   ├── ai-generation/
│       │   │   ├── assets/
│       │   │   ├── publishing/
│       │   │   ├── notifications/
│       │   │   ├── audit/
│       │   │   └── jobs/
│       │   ├── app.module.ts
│       │   └── main.ts
│       ├── test/                        # Integration & security tests
│       └── package.json
│
├── services/
│   └── ai-engine/                       # Independent Python FastAPI AI service
│       ├── app/
│       │   ├── main.py
│       │   ├── config.py
│       │   ├── auth.py                  # Service-token verification
│       │   └── routers/
│       ├── llm/                         # LLMProvider + OllamaProvider
│       ├── image/                       # ImageProvider + ComfyUIProvider + DisabledProvider
│       ├── memory/                      # Hierarchical narrative memory builder
│       ├── prompts/                     # Versioned prompt templates
│       ├── schemas/                     # Pydantic v2 output schemas
│       ├── tests/                       # Pytest suite
│       ├── Dockerfile
│       └── pyproject.toml
│
├── packages/
│   ├── shared-types/                    # Shared TS enums (CreationMode, RoleKey, AiCapability, etc.)
│   ├── api-contracts/                   # Shared Zod request/response schemas
│   └── config/                          # Shared tsconfig & eslint base configs
│
├── infrastructure/
│   ├── docker/                          # Dockerfiles & Postgres pgvector init SQL
│   ├── monitoring/                      # prometheus.yml & Grafana dashboards
│   └── storage/                         # MinIO bucket init scripts
│
└── docs/
    ├── architecture/
    │   ├── 01-system-architecture.md
    │   ├── 02-screens-and-user-journeys.md
    │   ├── 05-backend-module-architecture.md
    │   ├── 07-repository-structure.md
    │   └── 08-implementation-plan-and-risks.md
    ├── design/
    │   └── 03-design-system.md
    ├── database/
    │   └── 04-database-er-diagram.md
    └── api/
        └── 06-api-contract-plan.md
```

---

## 2. `.gitignore` & Secret-Prevention Policy

Before the very first commit to `https://github.com/Aurialedge/Verse.git`, we will commit a strict `.gitignore` excluding:
- **Environment & Secrets**: `.env`, `.env.*` (except `.env.example`), `*.pem`, `*.key`, `*.cert`, `*.p12`, `secrets/`, `service-account*.json`.
- **Dependencies & Build Outputs**: `node_modules/`, `.next/`, `dist/`, `build/`, `out/`, `.turbo/`, `*.tsbuildinfo`, `__pycache__/`, `.venv/`, `*.pyc`.
- **Local Runtime Data & Uploads**: `uploads/`, `storage-local/`, `minio-data/`, `postgres-data/`, `redis-data/`, `*.sqlite`, `*.log`, `logs/`.
- **IDE / OS / Test Artifacts**: `.DS_Store`, `Thumbs.db`, `.vscode/settings.json` (optional local), `coverage/`, `playwright-report/`, `test-results/`.

### Pre-Commit Verification Rule (Every Phase)
Before every `git commit` + `git push`:
1. Inspect `git status` and `git diff --cached` to confirm no `.env`, secret keys, tokens, passwords, or local binary dumps are staged.
2. Verify only `.env.example` contains placeholder values (`CHANGE_ME_*`).
3. Confirm clean build/test status for the phase being committed.
