# VERSE

> **"Your imagination. Your universe. Your manga."**

VERSE is a collaborative, AI-powered manga creation platform designed to let solo creators and creative teams build fictional universes, write stories, manage characters, illustrate panels, compose manga pages, and publish chapters inside one cohesive creative environment.

## Creation Modes

Every project enforces one of three backend-governed creation modes:

1. **Creator Mode** — Entirely manual creation. All AI endpoints strictly return `403 AI_DISABLED_IN_CREATOR_MODE` and record an `AI_DENIED` audit log.
2. **AI Assistance Mode** — AI actively assists across story and visuals. Generated outputs always require human approval.
3. **Limited AI Assistance Mode** — Owners toggle each of the 9 individual AI capabilities on or off.

## Architecture & Documentation

- [Implemented API & Env Reference (`/api/v1`)](docs/api/implemented-api-reference.md)
- [01 — System Architecture](docs/architecture/01-system-architecture.md)
- [02 — Screens & User Journeys](docs/architecture/02-screens-and-user-journeys.md)
- [03 — UI/UX Design System](docs/design/03-design-system.md)
- [04 — Database ER Diagram](docs/database/04-database-er-diagram.md)
- [05 — Backend Module Architecture](docs/architecture/05-backend-module-architecture.md)
- [06 — API Contract Plan](docs/api/06-api-contract-plan.md)
- [07 — Repository Structure & Secret Hygiene](docs/architecture/07-repository-structure.md)
- [08 — Phase-Wise Implementation Plan](docs/architecture/08-implementation-plan-and-risks.md)
- [09 — Editorial Redesign Plan](docs/design/09-editorial-redesign-plan.md)

## Monorepo Structure

- `apps/web` — Next.js App Router frontend (Editorial manuscript experience + creative studio)
- `apps/api` — NestJS 11 modular monolith (Prisma 6, PostgreSQL/pgvector, Redis, RBAC, Sessions, AI Policy)
- `packages/shared-types` — Shared TypeScript types, RBAC permission matrices, error codes, and policy constants
- `infrastructure/docker` — PostgreSQL extension bootstrap SQL (`pgcrypto`, `citext`, `vector`)
- `docker-compose.yml` — PostgreSQL 16 + pgvector, Redis 7, and optional MinIO profile

## Local Development

```bash
# 1. Install workspace dependencies
npm install

# 2. Configure environment (never commit .env)
cp .env.example .env

# 3. Start PostgreSQL (with pgvector) & Redis
docker compose up -d

# 4. Generate Prisma client, run migrations, and seed roles/permissions
npm run db:generate
npm run db:migrate:deploy
npm run db:seed

# 5. Start Core API (http://localhost:4000/api/v1) and Web (http://localhost:3000)
npm run dev:api
npm run dev
```

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run test:api
npm run build
```

## Secret Hygiene

Never commit `.env`, API keys, tokens, certificates, or local uploads. Copy `.env.example` to `.env` for local configuration.
