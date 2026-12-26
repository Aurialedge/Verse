# VERSE
## Project Guidance Document (PGD)
### Collaborative AI-Powered Manga Creation Platform

**Document Version:** 1.0  
**Date:** 27 December 2026  
**Project Status:** Planning and Architecture  
**Category:** Full-Stack Engineering | Generative AI | Distributed Systems | Real-Time Collaboration

**Product tagline:** Your imagination. Your universe. Your manga.

---

# 1. Executive Summary

## 1.1 Project Overview

VERSE is a collaborative, AI-powered manga creation platform designed to enable individuals and teams to conceptualize, write, illustrate, organize, and publish their own manga universes.

The platform combines traditional storytelling workflows, AI-assisted content creation, visual generation, and real-time collaboration within a unified creative environment.

Unlike conventional AI image generators, Verse will provide a structured environment in which stories, characters, locations, chapters, scenes, and manga panels are interconnected.

Users will have complete control over how much artificial intelligence participates in their creative process.

The platform will support three distinct creation modes:

1. Creator Mode — completely manual creation without AI assistance.
2. AI Assistance Mode — AI acts as an active creative collaborator.
3. Limited AI Assistance Mode — users selectively enable AI capabilities according to their requirements.

Verse will additionally support collaborative workspaces where multiple creators can contribute to the same manga project with different roles and permissions.

## 1.2 Vision

To democratize manga creation by providing a professional creative environment where anyone can develop original stories and transform their imagination into complete visual narratives.

## 1.3 Mission

- Make manga creation accessible to people without professional illustration skills.
- Preserve complete creative ownership and control for creators.
- Provide intelligent AI assistance without forcing AI into every workflow.
- Enable writers, illustrators, editors, and creators to collaborate.
- Maintain narrative and visual consistency across long-running manga projects.
- Build a scalable creative ecosystem supporting multiple projects and creators.

## 1.4 Core Product Principles

1. Creator-first design.
2. AI as an optional capability.
3. Human-controlled creative decisions.
4. Consistency across stories and characters.
5. Collaboration as a first-class feature.
6. Modular and scalable backend architecture.
7. Modern, intuitive and immersive user experience.
8. Portability of stories and creative assets.

---

# 2. Problem Statement

Existing AI image-generation applications primarily focus on generating individual images from text prompts.

However, creating an actual manga involves substantially more than generating illustrations.

A manga creator needs to manage:

- Story premises and overarching narratives.
- Character personalities and relationships.
- World-building and lore.
- Story arcs and timelines.
- Chapter progression.
- Individual scenes and dialogues.
- Visual character references.
- Panel compositions.
- Speech bubbles and typography.
- Continuity across chapters.
- Collaboration between multiple creators.

Most generic image-generation tools do not provide an integrated environment for managing these relationships.

Additionally, creators may want different levels of AI involvement. Some want complete manual control, while others want AI to assist with writing, illustrations, or selected creative tasks.

Verse addresses these problems through a unified storytelling and manga-production environment.

---

# 3. Product Scope

## 3.1 Primary Modules

The platform will contain eight major modules.

| Module | Responsibility |
|---|---|
| Identity Management | Authentication, users and profiles |
| Universe Management | Worlds, characters, locations and lore |
| Story Studio | Story arcs, chapters, scenes and dialogue |
| AI Co-Creator | LLM-based creative assistance |
| Visual Studio | Character and image generation |
| Manga Composer | Panel layouts and page composition |
| Collaboration Studio | Shared workspaces and real-time editing |
| Publishing Studio | Preview, export and sharing |

## 3.2 Target Users

### Aspiring Manga Creators
People with story ideas but limited illustration or writing experience.

### Independent Writers
Writers who want to convert written stories into visual manga.

### Digital Artists
Artists who want a structured environment for developing characters and visual narratives.

### Manga Enthusiasts
People interested in creating original fictional universes.

### Creative Teams
Groups of writers, illustrators, editors and project coordinators collaborating on manga projects.

---

# 4. Creation Modes

The creation-mode system is one of Verse's most important product differentiators.

Every manga project will have a creation mode.

## 4.1 Creator Mode — Zero AI Assistance

**Objective:** Provide a complete manga creation environment without AI involvement.

Capabilities:

- Manual story writing.
- Character creation and management.
- Manual world-building.
- Chapter and scene management.
- Dialogue editing.
- Manual storyboard creation.
- Artwork uploads.
- Manga page composition.
- Comments and collaboration.
- Version history.
- Export and publishing.

AI creative operations must be disabled at the backend, not merely hidden in the frontend.

## 4.2 AI Assistance Mode — AI Co-Creator

**Objective:** Provide active AI assistance throughout the creative process.

Capabilities:

- Story idea generation.
- Story expansion.
- World-building assistance.
- Character generation.
- Character backstory generation.
- Relationship suggestions.
- Plot development.
- Story arc generation.
- Chapter outlines.
- Scene generation.
- Dialogue generation.
- Plot-hole detection.
- Story consistency analysis.
- Character visual generation.
- Manga panel generation.
- Background generation.

The AI should operate using project context rather than generating disconnected content.

All generated content must be presented for creator approval before becoming part of the canonical story.

## 4.3 Limited AI Assistance Mode — Selective AI

**Objective:** Allow creators to control precisely where AI participates.

Individual capabilities will be configurable.

| Capability | Configuration |
|---|---|
| Story generation | On/Off |
| Character generation | On/Off |
| Dialogue assistance | On/Off |
| Plot analysis | On/Off |
| Grammar assistance | On/Off |
| Character image generation | On/Off |
| Background generation | On/Off |
| Panel generation | On/Off |
| Story continuity checks | On/Off |

Example:

A creator might manually write an entire manga but enable AI only for:

- Background generation.
- Character reference artwork.
- Grammar checking.
- Plot consistency analysis.

## 4.4 Mode Enforcement

Creation modes must be enforced through backend authorization policies.

Proposed configuration:

    Project
       |
       v
    Creation Mode
       |
       +---- CREATOR
       |       |
       |       +---- AI operations disabled
       |
       +---- AI_ASSISTANCE
       |       |
       |       +---- AI capabilities enabled
       |
       +---- LIMITED_AI
               |
               +---- Evaluate individual capabilities

Important requirements:

- Mode changes must be audited.
- Existing creative content must never be deleted when changing modes.
- Pending AI jobs must be handled safely when a mode changes.
- Mode changes must respect project permissions.
- AI capabilities must be checked on every relevant backend operation.

---

# 5. Collaboration System

Collaboration will be a major feature rather than an optional add-on.

## 5.1 Project Membership

Users will be able to invite other creators to their manga projects.

Each project will maintain an independent membership system.

## 5.2 Default Roles

| Role | Permissions |
|---|---|
| Owner | Complete project control |
| Admin | Member and project management |
| Writer | Story, chapters and dialogue |
| Illustrator | Artwork, characters and panels |
| Editor | Reviews, comments and approvals |
| Viewer | Read-only access |

Permissions will be customizable in future releases.

## 5.3 Collaboration Features

### Project Invitations
- Invite users.
- Accept or reject invitations.
- Revoke invitations.
- Remove members.
- Manage membership.

### Real-Time Presence
- Display currently active members.
- Show users editing a particular document.
- Display collaborator cursors where appropriate.
- Notify users when collaborators join or leave.

### Shared Editing
- Simultaneous document editing.
- Automatic synchronization.
- Conflict resolution.
- Document snapshots.
- Version restoration.

### Review System
- Chapter comments.
- Scene-specific comments.
- Panel feedback.
- Comment threads.
- Content approval workflows.

### Activity Tracking
- Member joined.
- Chapter created.
- Scene modified.
- Artwork uploaded.
- Panel generated.
- Content approved.
- Chapter published.

## 5.4 Collaboration Architecture

Use:

- Yjs for CRDT-based collaborative editing.
- Socket.IO for real-time communication and presence.
- PostgreSQL for persistent document metadata and snapshots.
- Redis for ephemeral coordination where necessary.

Yjs document updates will be persisted periodically, with snapshots and recovery mechanisms.

The collaboration service must verify project membership and permissions during connection and document access.

---

# 6. Functional Requirements

## 6.1 Authentication and Identity

- User registration.
- Login and logout.
- Password hashing.
- Session management.
- Secure authentication cookies.
- Password recovery.
- User profile management.
- Account deletion.
- Project ownership.

## 6.2 Universe Management

Users should be able to create multiple fictional universes.

Each universe should support:

- Name.
- Description.
- Genre.
- Setting.
- Historical background.
- Rules and laws.
- Power systems.
- Factions.
- Locations.
- Timelines.
- Important historical events.
- Lore entries.

## 6.3 Character Management

Each character should contain:

- Name.
- Age.
- Gender presentation, if supplied by the creator.
- Role.
- Personality.
- Backstory.
- Physical appearance.
- Abilities.
- Weaknesses.
- Motivations.
- Relationships.
- Character development.
- Reference artwork.

Characters should have structured records rather than existing only as descriptions inside an LLM conversation.

## 6.4 Story Management

The story hierarchy will be:

    MANGA PROJECT
        |
        +---- STORY ARCS
        |       |
        |       +---- CHAPTERS
        |               |
        |               +---- SCENES
        |                       |
        |                       +---- DIALOGUE
        |
        +---- CHARACTERS
        +---- LOCATIONS
        +---- LORE

Each chapter should support:

- Title.
- Summary.
- Chapter number.
- Status.
- Scene sequence.
- Dialogue.
- Linked characters.
- Linked locations.
- Version history.

## 6.5 Visual Management

- Character reference sheets.
- Character expressions.
- Character poses.
- Background assets.
- Scene illustrations.
- Manga panels.
- Image variations.
- Asset tagging.
- Asset replacement.
- Image version history.

## 6.6 Publishing

- Manga chapter preview.
- Manga page export.
- PNG export.
- PDF export.
- Private project sharing.
- Public manga pages in a later release.
- Exportable story metadata.

---

# 7. UI/UX Product Requirements

The frontend must be designed as a premium creative application.

It must not resemble a generic administrative dashboard or a conventional CRUD application.

## 7.1 Design Philosophy

**Visual direction: Premium creative studio + modern editorial interface.**

Design inspirations:

- Figma — professional editing and collaboration.
- Notion — structured content management.
- Linear — clean information architecture.
- Milanote — visual organization.
- Procreate — creative workspace.
- Modern manga publishing applications — page composition.

These are design references, not interfaces to copy.

## 7.2 Visual Identity

Recommended direction:

- Dark-first interface.
- Warm neutral surfaces.
- Deep charcoal backgrounds.
- Subtle violet or indigo accents.
- Elegant typography.
- Strong visual hierarchy.
- Minimal unnecessary borders.
- Smooth transitions.
- Contextual toolbars.
- Generous whitespace.

Suggested design tokens:

| Token | Direction |
|---|---|
| Background | Deep charcoal |
| Surface | Layered dark grey |
| Primary | Electric violet |
| Secondary | Muted indigo |
| Text | Warm white |
| Secondary text | Cool grey |
| Success | Muted green |
| Warning | Amber |
| Error | Muted red |

A light theme should also be supported.

## 7.3 Typography

Recommended fonts:

- Inter or Geist for application UI.
- Space Grotesk for prominent headings.
- A suitable Japanese font for manga text where required.
- Noto Sans for multilingual content.

Typography must remain readable and consistent.

## 7.4 Main Application Screens

### A. Landing Page

Should contain:

- Strong hero section.
- Product explanation.
- Creation-mode showcase.
- Feature demonstrations.
- Sample manga previews.
- Collaboration demonstration.
- Getting-started CTA.

The landing page should communicate that Verse is a creative ecosystem, not simply an AI image generator.

### B. Dashboard

The dashboard should contain:

- Recent projects.
- Project thumbnails.
- Recently edited chapters.
- Pending invitations.
- Collaborator activity.
- Creation shortcuts.
- Project search.
- Templates.

### C. Project Workspace

The primary workspace should use a persistent navigation sidebar.

Suggested structure:

    SIDEBAR
      |
      +---- Overview
      +---- Story
      +---- Characters
      +---- World
      +---- Locations
      +---- Manga Pages
      +---- Assets
      +---- Collaboration
      +---- Settings

The main workspace should adapt to the selected module.

### D. Story Editor

A distraction-free writing environment.

Requirements:

- Rich text editing.
- Chapter navigation.
- Scene hierarchy.
- Dialogue formatting.
- Character references.
- Autosave.
- Version history.
- Comments.
- Optional AI assistant panel.

### E. Visual Studio

A visual asset workspace with:

- Reference gallery.
- Character selection.
- Prompt configuration.
- Generation controls.
- Image variations.
- Regeneration.
- Asset history.
- Preview and comparison.

### F. Manga Composer

A dedicated canvas-based editor.

Requirements:

- Multiple page layouts.
- Drag-and-drop panels.
- Resizable panels.
- Panel ordering.
- Speech bubbles.
- Dialogue text.
- Image cropping.
- Page previews.
- Undo/redo.
- Keyboard shortcuts.
- Export controls.

### G. Collaboration Workspace

- Member list.
- Online presence.
- Comments.
- Notifications.
- Review status.
- Version history.
- Permission management.

## 7.5 Frontend Technology

| Technology | Purpose |
|---|---|
| Next.js | Application framework |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| shadcn/ui | UI primitives |
| Framer Motion / Motion | Animations |
| Zustand | Client state |
| TanStack Query | Server state |
| TipTap | Rich text editor |
| Yjs | Collaborative document state |
| Socket.IO Client | Real-time events |
| React Konva | Manga composition canvas |
| React Hook Form | Form management |
| Zod | Schema validation |
| Lucide | Icons |

Use a consistent component system and design tokens.

Animations should be subtle and purposeful. Avoid unnecessary motion that makes editing slower.

## 7.6 Frontend Quality Requirements

- Responsive layouts.
- Keyboard accessibility.
- Loading skeletons.
- Optimistic updates where safe.
- Empty states.
- Error boundaries.
- Undo/redo where appropriate.
- Autosave indicators.
- Offline/reconnection states for collaboration.
- Accessible contrast.
- Consistent interaction patterns.

---

# 8. Technical Architecture

## 8.1 Architectural Approach

Use a modular monolith for the primary backend, with an independently deployed Python AI engine and dedicated real-time collaboration infrastructure.

Do not begin with dozens of microservices.

The architecture should support future extraction of high-load components.

## 8.2 Technology Stack

### Frontend

- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Motion.
- Zustand.
- TanStack Query.
- TipTap.
- Yjs.
- React Konva.

### Core Backend

- Node.js.
- TypeScript.
- NestJS.
- REST APIs.
- Socket.IO.
- Prisma.

### Database and Storage

- PostgreSQL.
- Redis.
- pgvector.
- MinIO for local object storage.

### AI Engine

- Python.
- FastAPI.
- Ollama.
- Hugging Face.
- ComfyUI.
- PyTorch.
- Pydantic.
- LangGraph in later stages.

### Infrastructure

- Docker.
- Docker Compose.
- GitHub Actions.
- OpenTelemetry.
- Prometheus.
- Grafana.
- Nginx or an appropriate reverse proxy.

## 8.3 High-Level Architecture

    USER
      |
      v
    NEXT.JS APPLICATION
      |
      v
    BACKEND API
      |
      +------ AUTH MODULE
      |
      +------ PROJECT MODULE
      |
      +------ STORY MODULE
      |
      +------ UNIVERSE MODULE
      |
      +------ COLLABORATION MODULE
      |
      +------ AI POLICY GATEWAY
      |
      +------ ASSET MODULE
      |
      +------ PUBLISHING MODULE
      |
      v
    POSTGRESQL / REDIS
      |
      +------ REAL-TIME COLLABORATION
      |          |
      |          +------ YJS
      |          +------ SOCKET.IO
      |
      +------ BACKGROUND JOB QUEUE
                 |
                 +------ STORY AI WORKER
                 |
                 +------ IMAGE WORKER
                 |
                 +------ ANALYSIS WORKER
                            |
                            v
                       PYTHON AI ENGINE
                            |
                 +----------+----------+
                 |                     |
               OLLAMA                COMFYUI
                 |                     |
                 +----------+----------+
                            |
                            v
                       ASSET STORAGE

## 8.4 Backend Module Boundaries

1. Identity Module.
2. Users Module.
3. Projects Module.
4. Membership Module.
5. Authorization Module.
6. Universe Module.
7. Character Module.
8. Story Module.
9. Chapter Module.
10. Scene Module.
11. Collaboration Module.
12. AI Policy Module.
13. AI Generation Module.
14. Asset Module.
15. Publishing Module.
16. Notification Module.
17. Audit Module.
18. Background Jobs Module.

Each module should have defined responsibilities and controlled dependencies.

---

# 9. Backend Engineering Design

The backend is a major focus of this project.

## 9.1 API Design

Use REST APIs with versioning.

Base URL:

    /api/v1

Core endpoints:

### Authentication

    POST   /auth/register
    POST   /auth/login
    POST   /auth/logout
    POST   /auth/refresh
    GET    /auth/me

### Projects

    GET    /projects
    POST   /projects
    GET    /projects/:id
    PATCH  /projects/:id
    DELETE /projects/:id

### Members

    GET    /projects/:id/members
    POST   /projects/:id/invitations
    PATCH  /projects/:id/members/:userId
    DELETE /projects/:id/members/:userId

### Universe

    POST   /projects/:id/characters
    GET    /projects/:id/characters
    PATCH  /characters/:id
    DELETE /characters/:id

    POST   /projects/:id/locations
    POST   /projects/:id/lore

### Story

    POST   /projects/:id/arcs
    POST   /arcs/:id/chapters
    POST   /chapters/:id/scenes
    PATCH  /scenes/:id
    POST   /scenes/:id/dialogues

### AI

    POST   /projects/:id/ai/story/generate
    POST   /projects/:id/ai/character/generate
    POST   /projects/:id/ai/plot/analyze
    POST   /projects/:id/ai/dialogue/suggest

### Generation

    POST   /projects/:id/generations
    GET    /generations/:id
    POST   /generations/:id/cancel

### Assets

    POST   /projects/:id/assets
    GET    /projects/:id/assets
    DELETE /assets/:id

### Publishing

    POST   /chapters/:id/export
    GET    /exports/:id

Every endpoint must verify authentication, membership, resource ownership and required permissions.

## 9.2 Background Job Architecture

Image generation and LLM requests must be asynchronous.

Example:

    CLIENT
       |
       v
    GENERATION REQUEST
       |
       v
    VALIDATE REQUEST
       |
       v
    CREATE PERSISTENT JOB
       |
       v
    PUBLISH JOB
       |
       v
    WORKER
       |
       v
    AI MODEL
       |
       v
    SAVE RESULT
       |
       v
    UPDATE JOB STATUS
       |
       v
    NOTIFY CLIENT

Use BullMQ and Redis initially.

PostgreSQL will remain the source of truth for persistent generation state.

## 9.3 Job Lifecycle

Suggested states:

- PENDING
- QUEUED
- PROCESSING
- COMPLETED
- FAILED
- CANCEL_REQUESTED
- CANCELLED

Implement:

- Idempotency.
- Retry policies.
- Exponential backoff.
- Job priorities.
- Worker heartbeats.
- Lease expiration.
- Stale-job recovery.
- Failure tracking.
- Dead-letter handling.
- Graceful shutdown.

For stronger guarantees, use a transactional outbox to ensure committed database jobs are reliably published.

## 9.4 Caching

Use Redis for:

- Session-related data where appropriate.
- Rate-limit counters.
- Frequently accessed project metadata.
- Temporary collaboration state.
- Job queue coordination.
- Short-lived generation status.

Cache invalidation must be explicit.

Do not use Redis as the only persistent storage for important project data.

## 9.5 Database Performance

Implement:

- Appropriate indexes.
- Foreign-key constraints.
- Composite unique constraints.
- Query optimization.
- Pagination.
- Transaction boundaries.
- Connection pooling.
- Optimistic locking for ordinary document metadata.
- Database migration management.

For large activity and audit tables, consider partitioning only when actual workload justifies it.

---

# 10. Database Design

PostgreSQL will be the primary source of truth.

## 10.1 Core Tables

### Identity

- users
- user_profiles
- sessions

### Project Management

- manga_projects
- project_members
- project_invitations
- roles
- permissions
- role_permissions

### Universe

- worlds
- characters
- character_relationships
- locations
- lore_entries
- story_timelines
- timeline_events

### Story

- story_arcs
- chapters
- scenes
- dialogue_lines
- document_versions
- document_snapshots

### Visual Content

- manga_pages
- panels
- assets
- character_references
- generation_results

### Collaboration

- comments
- comment_threads
- document_updates
- activity_logs
- notifications

### AI

- ai_policies
- ai_generation_jobs
- ai_usage_logs
- ai_conversations
- ai_messages
- story_memories
- prompt_versions
- embeddings_metadata

## 10.2 Important Relationships

    USER
      |
      +------ PROJECT_MEMBERS
      |
      +------ MANGA_PROJECT
                  |
                  +------ WORLD
                  |        |
                  |        +------ CHARACTERS
                  |        +------ LOCATIONS
                  |        +------ LORE
                  |
                  +------ STORY_ARCS
                  |        |
                  |        +------ CHAPTERS
                  |                 |
                  |                 +------ SCENES
                  |                          |
                  |                          +------ DIALOGUE
                  |
                  +------ MANGA_PAGES
                  |        |
                  |        +------ PANELS
                  |                 |
                  |                 +------ ASSETS
                  |
                  +------ AI_POLICIES
                  +------ AI_GENERATION_JOBS
                  +------ COMMENTS
                  +------ DOCUMENT_VERSIONS
                  +------ ACTIVITY_LOGS

## 10.3 Database Standards

- UUID primary keys.
- Proper foreign-key relationships.
- Composite uniqueness constraints.
- created_at and updated_at.
- Soft deletion where necessary.
- Audit information.
- Database-level authorization-sensitive constraints.
- Schema migrations.
- Versioning.

Avoid putting the entire story inside one unstructured JSON column.

Use relational tables for important entities and JSONB only for flexible metadata and configuration.

---

# 11. AI Architecture

## 11.1 AI Philosophy

Verse will use existing open-weight models and local inference initially.

We will not train a foundation model from scratch.

The AI engine will provide model-independent interfaces so that additional local or hosted model providers can be introduced later.

## 11.2 LLM Integration

Initial candidates:

- Qwen-family instruction models.
- Other compatible open-weight instruction models.
- Small local embedding models.

Use Ollama for local experimentation and model serving.

The exact model must be selected through quality, latency, memory and license evaluation.

## 11.3 Image Generation

Initial technologies:

- ComfyUI.
- Stable Diffusion 1.5.
- Manga-oriented checkpoints with suitable licenses.
- Compatible image-conditioning workflows.
- ESRGAN-based upscaling.
- Inpainting and image-to-image workflows.

Image generation must be modular and replaceable.

## 11.4 AI Service Architecture

Python FastAPI will expose internal endpoints.

    POST /internal/v1/story/generate
    POST /internal/v1/story/analyze
    POST /internal/v1/character/generate
    POST /internal/v1/scene/generate
    POST /internal/v1/panel/prompt
    POST /internal/v1/image/generate

These services will communicate with the core backend using authenticated service-to-service requests.

## 11.5 Structured AI Outputs

AI outputs must be validated.

Use:

- Pydantic.
- JSON schemas.
- Type validation.
- Semantic validation.
- Controlled persistence.

Example character output:

    {
      "name": "Kael",
      "role": "Protagonist",
      "personality": ["Reserved", "Curious"],
      "backstory": "...",
      "abilities": ["Memory manipulation"],
      "weaknesses": ["..."]
    }

Invalid outputs must not silently enter canonical story records.

## 11.6 Narrative Memory

A major challenge is maintaining story continuity.

The AI must not receive every chapter of a long manga with every request.

Use hierarchical context:

1. Universe memory.
2. Character memory.
3. Story arc memory.
4. Chapter memory.
5. Scene context.

Use PostgreSQL for structured narrative facts and pgvector for semantic retrieval.

Memory records should preserve references to their source content.

The AI should distinguish established facts from suggestions and unverified assumptions.

## 11.7 AI Generation Workflow

    USER REQUEST
         |
         v
    AUTHORIZATION
         |
         v
    MODE VALIDATION
         |
         v
    LOAD PROJECT CONTEXT
         |
         v
    CONTEXT RETRIEVAL
         |
         v
    MODEL EXECUTION
         |
         v
    OUTPUT VALIDATION
         |
         v
    USER REVIEW
         |
         v
    APPROVAL
         |
         v
    SAVE CONTENT

## 11.8 AI Agent Architecture — Future

Potential agents:

- Story Director.
- World Builder.
- Character Designer.
- Plot Analyst.
- Scene Writer.
- Dialogue Editor.
- Visual Director.
- Manga Layout Assistant.

Use LangGraph only when the workflows require explicit state transitions, branching, retries and multi-step orchestration.

---

# 12. Manga Visual Generation and Composition

## 12.1 Character Consistency

Character consistency is one of the most difficult problems.

Proposed strategy:

1. Store structured character attributes.
2. Generate reference sheets.
3. Allow creators to approve reference images.
4. Maintain consistent visual descriptions.
5. Use reference-image conditioning.
6. Experiment with character-specific LoRAs.
7. Provide regeneration and correction tools.

Perfect consistency should not be assumed.

## 12.2 Manga Generation Pipeline

    STORY
      |
      v
    CHAPTER
      |
      v
    SCENES
      |
      v
    PANEL DESCRIPTIONS
      |
      v
    VISUAL PROMPTS
      |
      v
    IMAGE GENERATION
      |
      v
    PANEL APPROVAL
      |
      v
    MANGA COMPOSER
      |
      v
    COMPLETE PAGE

## 12.3 Manga Composer

The composer should support:

- Multiple panel layouts.
- Custom panel dimensions.
- Drag-and-drop.
- Panel ordering.
- Image cropping.
- Speech bubbles.
- Dialogue.
- Sound effects.
- Text formatting.
- Undo and redo.
- Page preview.
- Export.

Use React Konva as an initial canvas implementation.

Store page composition as structured data, not just flattened images.

## 12.4 Text Rendering

Do not depend on diffusion models to render exact speech-bubble text.

Generate artwork first, then render speech bubbles and dialogue using the composition engine.

This ensures text remains editable and readable.

---

# 13. Asset Management

Generated artwork should not be stored directly in PostgreSQL.

Use object storage for files and PostgreSQL for metadata.

Initial storage:

- Local filesystem or MinIO.
- PostgreSQL asset metadata.
- Thumbnail generation.
- Asset versioning.
- MIME validation.
- File-size restrictions.
- Storage quotas.

Future production storage can use S3-compatible object storage.

The asset layer should hide storage-provider details from application modules.

---

# 14. Security Requirements

Security must be considered throughout development.

## 14.1 Authentication

- Secure password hashing.
- HTTP-only cookies.
- Appropriate SameSite and Secure settings.
- CSRF protection where applicable.
- Session invalidation.
- Rate limiting.

## 14.2 Authorization

- Project membership verification.
- Role-based access control.
- Resource-level authorization.
- Ownership checks.
- AI capability authorization.
- Invitation validation.

## 14.3 Application Security

- Input validation.
- Output encoding.
- SQL injection prevention.
- XSS protection.
- CORS configuration.
- File upload validation.
- Secrets management.
- Dependency scanning.
- Secure error handling.

## 14.4 AI Security

- Prompt injection resistance.
- Project context isolation.
- Tool permission checks.
- Structured output validation.
- Model output moderation where appropriate.
- Protection against unauthorized file or project access.
- Model and prompt version tracking.

## 14.5 Intellectual Property

- Respect model and checkpoint licenses.
- Provide controls over uploaded reference materials.
- Preserve user-created content ownership according to platform terms.
- Establish content reporting and takedown processes before public publishing.
- Avoid implying that AI-generated content automatically has a particular legal copyright status.

---

# 15. Non-Functional Requirements

| Category | Requirement |
|---|---|
| Reliability | Recoverable background jobs |
| Availability | Graceful degradation during AI outages |
| Security | Project-level authorization |
| Performance | Efficient CRUD operations |
| Scalability | Independently scalable workers |
| Consistency | Transaction-safe data operations |
| Collaboration | Concurrent editing without silent data loss |
| Maintainability | Modular architecture |
| Observability | Structured logs and metrics |
| Extensibility | Pluggable AI providers |
| Portability | Exportable user-created content |

## Initial Engineering Targets

These are proposed targets to validate through benchmarks:

- Ordinary API CRUD requests: p95 below 300 ms under the defined test workload.
- Real-time collaboration propagation: p95 below 500 ms under local test conditions.
- No silent document overwrites.
- No unauthorized cross-project access.
- Recoverable queued jobs after worker restart.
- AI generation must not block ordinary API requests.

Image generation latency will be measured separately because it depends heavily on hardware and model configuration.

---

# 16. Testing Strategy

## 16.1 Unit Testing

Test individual modules and business logic.

Technologies:

- Jest or Vitest.
- Pytest.

## 16.2 Integration Testing

Test:

- Database transactions.
- Authentication.
- Project permissions.
- Job creation.
- Queue processing.
- AI service communication.
- Asset storage.

## 16.3 End-to-End Testing

Use Playwright for:

- Registration.
- Project creation.
- Story editing.
- Collaboration invitations.
- Permission enforcement.
- AI generation.
- Manga export.

## 16.4 Load Testing

Use k6.

Evaluate:

- API throughput.
- Database connection behavior.
- Queue throughput.
- Concurrent users.
- Real-time connections.
- Worker processing.
- Memory consumption.

## 16.5 Critical Failure Scenarios

1. Worker crashes during image generation.
2. Duplicate job delivery.
3. Redis temporarily becomes unavailable.
4. AI model becomes unavailable.
5. Two users edit the same document.
6. A user loses project membership.
7. An invitation expires.
8. A user attempts unauthorized asset access.
9. A generation request is submitted repeatedly.
10. A database transaction fails during job creation.

---

# 17. DevOps and Infrastructure

## 17.1 Local Development

Use Docker Compose for:

- PostgreSQL.
- Redis.
- MinIO.
- Core backend.
- Python AI service.
- Monitoring infrastructure.

Run GPU-dependent inference services with appropriate local hardware access.

## 17.2 CI/CD

GitHub Actions should perform:

1. Linting.
2. Type checking.
3. Unit testing.
4. Integration testing.
5. Build validation.
6. Dependency/security checks.
7. Docker image building.

Deployment should happen only after successful validation.

## 17.3 Monitoring

Use OpenTelemetry for traces and metrics instrumentation.

Prometheus and Grafana will monitor:

- API latency.
- Error rates.
- Queue depth.
- Worker health.
- Database connections.
- Redis performance.
- AI generation duration.
- Asset storage usage.

Use structured logs with request IDs and job IDs for debugging.

---

# 18. Repository Structure

Recommended monorepo:

    verse/
    |
    +---- apps/
    |      |
    |      +---- web/
    |      |       +---- app/
    |      |       +---- components/
    |      |       +---- features/
    |      |       +---- hooks/
    |      |       +---- lib/
    |      |
    |      +---- api/
    |              +---- src/
    |              |      +---- modules/
    |              |      +---- common/
    |              |      +---- infrastructure/
    |              |      +---- config/
    |              |
    |              +---- prisma/
    |
    +---- services/
    |      |
    |      +---- ai-engine/
    |              +---- app/
    |              +---- llm/
    |              +---- memory/
    |              +---- image/
    |              +---- prompts/
    |              +---- schemas/
    |              +---- tests/
    |
    +---- packages/
    |      |
    |      +---- shared-types/
    |      +---- api-contracts/
    |      +---- config/
    |
    +---- infrastructure/
    |      +---- docker/
    |      +---- monitoring/
    |      +---- storage/
    |
    +---- docs/
    |      +---- architecture/
    |      +---- database/
    |      +---- api/
    |      +---- decisions/
    |
    +---- docker-compose.yml
    +---- package.json
    +---- README.md

---

# 19. Development Roadmap

The development process will be divided into eight phases.

## Phase 0 — Product and Architecture Foundation

Estimated duration: 3–5 days.

Tasks:

- Finalize PRD.
- Finalize user journeys.
- Define creation modes.
- Define collaboration requirements.
- Create system architecture.
- Create database ER diagram.
- Define API contracts.
- Establish ADRs.
- Create repository structure.

Deliverables:

- Approved PRD.
- Architecture diagrams.
- Database design.
- API specification.
- Repository initialized.

## Phase 1 — Core Platform

Estimated duration: 1–2 weeks.

Tasks:

- Authentication.
- User profiles.
- Project management.
- Creation-mode configuration.
- Universe management.
- Character management.
- Chapter management.
- Scene management.
- Story editor.

Deliverable:

A working manual manga creation platform.

## Phase 2 — Authorization and Collaboration Foundation

Estimated duration: 1–2 weeks.

Tasks:

- Project memberships.
- Invitations.
- RBAC.
- Permissions.
- Comments.
- Activity logs.
- Audit records.
- Document versions.

Deliverable:

A multi-user project workspace with secure permissions.

## Phase 3 — Real-Time Collaboration

Estimated duration: 1–2 weeks.

Tasks:

- Yjs integration.
- Socket.IO integration.
- Shared document editing.
- Presence.
- Synchronization.
- Persistence of updates.
- Recovery.
- Conflict testing.

Deliverable:

A working collaborative writing environment.

## Phase 4 — AI Story Studio

Estimated duration: 2–3 weeks.

Tasks:

- Ollama integration.
- FastAPI service.
- Story generation.
- Character generation.
- Dialogue assistance.
- Context retrieval.
- AI policy enforcement.
- Structured output validation.
- Story memory.
- Plot analysis.

Deliverable:

A functioning three-mode AI-assisted storytelling system.

## Phase 5 — Visual Studio

Estimated duration: 2–3 weeks.

Tasks:

- ComfyUI integration.
- Character reference generation.
- Scene prompt generation.
- Background generation.
- Panel generation.
- Image variations.
- Asset management.
- Generation job lifecycle.

Deliverable:

A functioning AI manga illustration workflow.

## Phase 6 — Manga Composer and Publishing

Estimated duration: 1–2 weeks.

Tasks:

- Canvas implementation.
- Panel layouts.
- Dialogue and speech bubbles.
- Page composition.
- Preview.
- Export.
- Publishing workflow.

Deliverable:

A usable manga chapter creation and export experience.

## Phase 7 — Production Engineering

Estimated duration: 2 weeks.

Tasks:

- Load testing.
- Database optimization.
- Queue reliability.
- Worker recovery.
- Security review.
- Observability.
- CI/CD.
- Deployment.
- Documentation.

Deliverable:

A stable, demonstrable first release.

**Estimated initial development: 13–17 weeks.**

The timeline is indicative for focused solo development. It excludes major scope expansion and extensive model training.

---

# 20. MVP Scope

The first public demonstration must allow a user to:

1. Register and log in.
2. Create a manga project.
3. Choose one of the three creation modes.
4. Create a fictional universe.
5. Create and manage characters.
6. Write chapters and scenes manually.
7. Invite collaborators.
8. Assign project roles.
9. Collaboratively edit story documents.
10. Use AI to generate or improve story content where permitted.
11. Generate character artwork.
12. Generate individual manga panels.
13. Arrange panels into pages.
14. Add dialogue and speech bubbles.
15. Preview a complete manga chapter.
16. Export the chapter.

Features such as subscriptions, public marketplaces, advanced AI agents, and video generation are outside the initial MVP.

---

# 21. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| Character inconsistency | Reference conditioning and character metadata |
| Long LLM context | Hierarchical memory and retrieval |
| High GPU consumption | Concurrency limits and job scheduling |
| Slow image generation | Asynchronous workers |
| Concurrent editing conflicts | Yjs and persistence |
| Unauthorized project access | RBAC and resource-level checks |
| Duplicate generation | Idempotency |
| Worker failures | Leases, retries and recovery |
| Storage growth | Compression, quotas and lifecycle policies |
| AI hallucinations | Structured outputs and creator approval |
| Excessive project complexity | Modular monolith and staged development |

---

# 22. Project Success Metrics

We will measure success through engineering and product indicators.

## Product Metrics

- Number of created manga projects.
- Number of completed chapters.
- Number of active collaborators.
- Number of exported manga pages.
- Creator-mode adoption.
- AI-assisted workflow adoption.
- Story completion rate.

## Engineering Metrics

- API p95 latency.
- Error rate.
- Queue processing time.
- Worker recovery time.
- Collaboration synchronization latency.
- Database query performance.
- Test coverage.
- Unauthorized access test failures.
- Resource consumption.

Metrics must be collected from actual usage and benchmarks, not invented for project documentation.

---

# 23. Future Scope

After the first release, potential additions include:

- Public manga publishing platform.
- Discover and follow creators.
- Community feedback.
- Manga ratings and reviews.
- Creator profiles and portfolios.
- Advanced collaborative workflows.
- Story branching.
- Multi-agent AI story development.
- Advanced character consistency.
- Custom model integrations.
- Multilingual manga support.
- Mobile application.
- Subscription and monetization.
- AI-assisted animation and motion comics.

---

# 24. Final Product Definition

VERSE is not intended to be another application that converts text prompts into random manga images.

It is intended to become a complete creative environment.

The platform brings together:

- Storytelling.
- World-building.
- Character development.
- Illustration.
- Manga composition.
- AI assistance.
- Human collaboration.
- Publishing.

The three creation modes ensure that AI remains under the creator's control.

The collaboration system allows creative teams to work together.

The structured universe and story architecture enable long-running narratives.

The visual studio transforms stories into manga artwork.

The backend architecture provides the reliability, security and scalability required for a serious multi-user platform.

**VERSE — Your imagination. Your universe. Your manga.**

---

# 25. Initial Development Priorities

The following documents must be completed before application implementation:

1. Product Requirements Document (PRD).
2. Detailed User Journey and Workflow Specification.
3. System Architecture Document.
4. Database ER Diagram and Schema Specification.
5. API Specification.
6. AI Architecture and Model Evaluation Document.
7. Collaboration and Synchronization Design.
8. UI/UX Design System.
9. Development and Testing Plan.
10. Architecture Decision Records.

**Development principle:** Every major feature must have a defined requirement, technical design, implementation task, testing strategy and acceptance criteria before being considered complete.