# VERSE

> **"Your imagination. Your universe. Your manga."**

VERSE is a collaborative, AI-powered manga creation platform designed to let solo creators and creative teams build fictional universes, write stories, manage characters, illustrate panels, compose manga pages, and publish chapters inside one cohesive creative environment.

## Creation Modes

Every project explicitly enforces one of three backend-governed creation modes:

1. **Creator Mode** — Entirely manual creation. All AI creative operations disabled.
2. **AI Assistance Mode** — AI actively assists across story and visuals. All generated outputs require human approval before becoming canon.
3. **Limited AI Assistance Mode** — Owners toggle each of the 9 individual AI capabilities on or off.

## Architecture & Documentation

- [01 — System Architecture](docs/architecture/01-system-architecture.md)
- [02 — Screens & User Journeys](docs/architecture/02-screens-and-user-journeys.md)
- [03 — UI/UX Design System](docs/design/03-design-system.md)
- [04 — Database ER Diagram](docs/database/04-database-er-diagram.md)
- [05 — Backend Module Architecture](docs/architecture/05-backend-module-architecture.md)
- [06 — API Contract Plan](docs/api/06-api-contract-plan.md)
- [07 — Repository Structure & Secret Hygiene](docs/architecture/07-repository-structure.md)
- [08 — Phase-Wise Implementation Plan](docs/architecture/08-implementation-plan-and-risks.md)

## Monorepo Structure

- `apps/web` — Next.js App Router frontend (TypeScript, Tailwind CSS, Framer Motion, Zustand, TanStack Query, React Hook Form, Zod, Lucide)
- `apps/api` — NestJS modular monolith *(Phase 2+)*
- `services/ai-engine` — Python FastAPI AI service *(Phase 4+)*
- `packages/shared-types` — Shared TypeScript types, enums, and policy constants

## Local Development (Phase 1 — Frontend Foundation)

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

> **Note:** Phase 1 runs the frontend studio against a typed local-preview repository (`apps/web/src/lib/api/`) persisted in `localStorage` so every flow (auth, onboarding, dashboard, project creation wizard, workspace shell, theme switching) works interactively. Real NestJS + PostgreSQL persistence connects in Phase 2.

## Secret Hygiene

Never commit `.env`, API keys, tokens, certificates, or local uploads. Copy `.env.example` to `.env` for local configuration.
