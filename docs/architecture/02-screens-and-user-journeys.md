# 02 — VERSE Frontend Screen Inventory & User Journeys

> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. Complete Screen Inventory

### A. Public & Marketing Routes

| ID | Route | Screen | Key Sections & Interactive Elements | Primary States |
|---|---|---|---|---|
| **PUB-01** | `/` | Landing Page | Sticky editorial nav, hero w/ tagline & dual CTAs, interactive product workspace preview, **interactive 3-Mode switcher** (Creator / AI Assistance / Limited AI), step-by-step workflow showcase, collaboration showcase, sample manga spread showcase, final CTA, footer | Default, mode-tab switching, responsive mobile drawer, light/dark toggle |
| **PUB-02** | `/modes` *(anchor on `/`)* | Creation Modes Deep Dive | Side-by-side comparison table of all 9 AI capabilities across the 3 modes, philosophy statement | Interactive capability preview |

### B. Authentication & Onboarding Routes

| ID | Route | Screen | Key Elements | Primary States |
|---|---|---|---|---|
| **AUTH-01** | `/signup` | Sign Up | Split-screen: manga visual panel + registration form (name, email, password strength meter, terms) | Idle, validation error, submitting, email-exists error |
| **AUTH-02** | `/login` | Login | Split-screen: email/password, remember-me, forgot password link, inline error feedback | Idle, invalid creds, rate-limited, redirecting |
| **AUTH-03** | `/forgot-password` | Forgot Password | Email input, reset request confirmation, resend countdown | Form, success confirmation |
| **AUTH-04** | `/reset-password` | Reset Password | Token verification, new password + confirm password | Valid token, expired token, success |
| **AUTH-05** | `/onboarding` | Onboarding & Profile Setup | Step 1: Display name, handle, bio, avatar; Step 2: Primary craft (Writer / Illustrator / Editor / Solo Creator); Step 3: Theme preference & default creation mode | Multi-step progress, skip option, complete → `/dashboard` |

### C. Global Studio Workspace Routes

| ID | Route | Screen | Key Elements | Primary States |
|---|---|---|---|---|
| **APP-01** | `/dashboard` | Creative Dashboard | Greeting + quick actions, **Recent Projects grid** (manga covers, mode badge, role pill, chapter count, last edited), **Templates carousel** (Shonen Action, Slice of Life, Sci-Fi Noir, Fantasy Epic, Blank), **Pending Invitations panel**, **Recent Activity feed**, search bar + filters (mode, genre, role, sort) | Populated, empty first-time creator, loading skeleton, filtered zero-results |
| **APP-02** | `/projects/new` | Project Creation Wizard | 4-step guided flow: (1) Identity: title, description, cover upload/preset, genre, reading direction (RTL/LTR); (2) Creation Mode selector (3 rich cards); (3) AI Capability matrix (auto-locked off for Creator, customizable for Limited AI, enabled for AI Assistance); (4) Initial Universe seed (world name, setting, tone) → Create | Step validation, back/next, creating, conflict/error |
| **APP-03** | `/profile` | Account & Profile Settings | User profile, password change, active sessions list + revoke, notification preferences, theme, account deletion confirmation | View, dirty/saving, destructive modal |
| **APP-04** | `/notifications` | Notifications Center | Filterable inbox (Invites, Comments, Approvals, AI Jobs, System), mark-read / mark-all-read | Unread, empty, loading |

### D. Project Workspace Routes (`/projects/[projectId]/...`)

Persistent shell: **Top Studio Bar** (breadcrumbs, active project & Creation Mode badge, global search `⌘K`, live collaborator avatars, notifications, quick export/preview) + **Collapsible Left Sidebar** (`Overview`, `Story Studio`, `Characters`, `World Building`, `Locations`, `Manga Pages`, `Assets`, `Collaboration`, `Settings`, plus `Visual Studio` shortcut) + **Optional Right Inspector Drawer**.

| ID | Route | Screen | Key Elements | Primary States |
|---|---|---|---|---|
| **PRJ-01** | `/projects/[id]` | Project Overview | Hero banner w/ cover & mode badge, KPI strip (chapters, scenes, characters, pages, assets — compact & typographic), Continue Writing cards, Character strip, Active AI Pending Approvals banner (hidden in Creator Mode), Collaborator presence & recent activity, Quick create buttons | Active, brand-new project empty guidance, Creator vs AI modes |
| **PRJ-02** | `/projects/[id]/story` | Story Studio | 3-pane layout: (Left) Arc → Chapter → Scene tree with drag reorder & status pills; (Center) Distraction-free TipTap rich editor, scene metadata header, structured **Dialogue block** inserter, `@character` & `#location` mentions, **Autosave & Sync status**, focus mode; (Right toggleable tabs) **Comments**, **Version History**, **AI Assistant** (mode-gated: shows "Disabled by Creator Mode" lock state if Creator, capability badges if Limited AI, active co-creator if AI Assistance) | Editing, collaborating (live cursors), autosaving, offline/reconnecting, read-only (Viewer), AI suggestion pending approval, Creator-mode lock |
| **PRJ-03** | `/projects/[id]/characters` | Character Studio | Searchable/filterable gallery (Protagonist, Antagonist, Supporting, Side) + split detail profile editor: structured tabs for **Overview**, **Appearance**, **Personality & Backstory**, **Abilities & Weaknesses**, **Relationships graph/list**, **Reference Images**, **Generate Artwork** (mode-gated link to Visual Studio) | Grid/list toggle, empty state, editing w/ dirty guard, unsaved warning, AI character suggestion review |
| **PRJ-04** | `/projects/[id]/world` | World Building | Universe overview, Setting & Atmosphere, Rules & Laws, Power Systems, Factions, **Lore Entries** (categorized searchable cards), **Historical Timeline** (ordered chronological events) | Populated, category filter, empty state, modal editor |
| **PRJ-05** | `/projects/[id]/locations` | Locations | Location cards w/ mood/reference thumbnails, architecture & lighting notes, linked scenes/chapters chips, create/edit drawer | Grid, empty, detail drawer |
| **PRJ-06** | `/projects/[id]/visual-studio` | Visual Studio | Mode-gated creative generation hub: (Left) Character & Location Reference selector, Prompt + Negative Prompt editor, style preset, aspect ratio, steps/seed/variations; (Center) Active canvas preview & **side-by-side comparison slider**; (Right) Generation queue, history & **Approve / Reject / Save as Asset / Use in Composer** workflow | Creator-mode disabled notice (still shows uploaded refs), AI-offline graceful state, queued/processing progress, completed variations, pending review |
| **PRJ-07** | `/projects/[id]/pages` | Manga Composer | Dedicated canvas studio: (Top) Page selector, reading direction (RTL/LTR), **layout template picker** (4-koma, 3-row, action spread, asymmetric, custom), undo/redo, zoom (`25%–200%`), snap-to-grid, **Preview Reader**, **Export (PNG / PDF)**; (Left) Assets/Panels/Speech Bubbles/SFX library rail; (Center) **React Konva interactive canvas** (drag/drop artwork into panels, resize panels, crop/pan inside frame, speech/thought/shout/narration bubbles, editable dialogue text, tail positioning, Japanese/Latin lettering styles); (Right) Contextual properties inspector (stroke, gutter, fill, opacity, font, layer order, z-index, panel comments) | Empty page, editing panel, editing text bubble, dragging asset, unsaved/saving, exporting, read-only (Viewer) |
| **PRJ-08** | `/projects/[id]/assets` | Assets Library | Filterable grid/table (All, Character Refs, Backgrounds, Panels, Uploads, Exports), tag filters, MIME/size/uploader metadata, upload dropzone w/ validation, version history drawer, usage map ("Used in Ch.2 Page 4"), replace/delete | Grid/list, uploading progress, validation error, empty, preview lightbox |
| **PRJ-09** | `/projects/[id]/collaboration` | Collaboration Studio | Tabs: **Members & Roles** (invite modal, pending invites w/ revoke/copy link, role selector, remove member w/ confirm), **Presence & Live Rooms**, **Review Threads** (filter open/resolved across chapters/scenes/panels), **Version History** (snapshot timeline + diff/restore), **Activity Feed** (chronological audit trail) | Active team, solo owner, pending invites, Viewer read-only |
| **PRJ-10** | `/projects/[id]/settings` | Project Settings | Tabs: **General** (title, description, cover, genre, reading direction, status), **Creation Mode & AI Policy** (mode switcher with safe-transition warning + 9 capability toggles + audit history), **Permissions** (6-role matrix reference + future-ready custom flags), **Storage & Usage** (quota bar by asset type, AI call counters), **Danger Zone** (archive, export archive, delete project w/ typed title confirmation) | Default, mode-change confirmation dialog, owner-only restrictions, saving |

### Global Modals, Drawers & Overlays
- **Command Palette (`⌘K / Ctrl+K`)**: Jump to chapters, scenes, characters, locations, pages, actions, theme switch.
- **Chapter Preview Reader Modal**: Full-screen distraction-free vertical scroll or RTL/LTR manga page-flip preview.
- **Export Modal**: Choose format (`PNG sequence`, `PDF chapter`, `JSON metadata`), scope (`Current Page` / `Full Chapter`), resolution (`1x Web`, `2x Print`), live export job status.
- **AI Approval Diff Drawer**: Side-by-side comparison of current canonical text vs. proposed AI output with **Approve & Insert**, **Approve as New Version**, **Edit Before Accepting**, **Reject**.
- **Unsaved Changes / Conflict Dialog**: Triggered on optimistic concurrency `409 CONFLICT` with reload vs. compare-and-reapply choices.

---

## 2. Core User Journeys

### Journey 1 — Solo Author in Creator Mode (Zero AI)
1. User lands on `/` → clicks **Creator Mode** tab to verify zero-AI commitment → signs up via `/signup` → completes `/onboarding`.
2. On `/dashboard`, clicks **New Project** → chooses *Blank Manga* → selects **CREATOR MODE** (AI capability toggles show locked `OFF`) → sets world name & reading direction (`RTL`).
3. Redirected to `/projects/[id]` — green `CREATOR MODE` badge is pinned in the header; no AI upsell banners appear anywhere.
4. Builds universe rules in **World Building**, adds protagonist/antagonist in **Character Studio**, uploads hand-drawn sketches in **Assets**.
5. Opens **Story Studio**, creates Arc 1 → Chapter 1 → Scene 1, writes prose and dialogue blocks with `@character` tags. Autosave shows `Saved`. AI tab states cleanly: *"AI is disabled for this project (Creator Mode)."*
6. Opens **Manga Pages**, picks a 4-panel layout, drags uploaded artwork into panels, crops & repositions, adds speech bubbles and dialogue text, previews chapter, exports PDF.

### Journey 2 — Writer Using AI Assistance Mode (Human-in-the-Loop)
1. Creator creates a project in **AI Assistance Mode**.
2. In **Story Studio**, selects Scene 2 → opens AI Assistant panel → chooses *"Expand scene outline"* or *"Suggest dialogue for Kael & Mira"*.
3. Backend enforces `AiPolicyGuard`, queues async BullMQ job with idempotency key, notifies client via Socket.IO progress event.
4. Result appears inside **AI Review Queue** (`PENDING_REVIEW`) — canonical scene text is **untouched**.
5. Creator opens **Approval Diff Drawer**, edits one line of dialogue, clicks **Approve & Insert** → creates a new `document_version` record and logs activity.
6. Opens **Visual Studio**, selects Kael's approved character ref, enters prompt, generates 4 variations → compares side-by-side → approves Variation #2 → saved to `assets` and immediately available in **Manga Composer**.

### Journey 3 — Hybrid Team Using Limited AI Mode
1. Owner creates project in **Limited AI Mode**, enabling **only** `BACKGROUND_GENERATION`, `CHARACTER_IMAGE_GENERATION`, `GRAMMAR_ASSISTANCE`, and `CONTINUITY_CHECKS` (disabling `STORY_GENERATION`, `DIALOGUE_ASSISTANCE`, `CHARACTER_GENERATION`, `PANEL_GENERATION`, `PLOT_ANALYSIS`).
2. Owner invites a **Writer** and an **Illustrator** and an **Editor** via **Collaboration Studio**.
3. Writer manually writes dialogue; clicking "Grammar Check" succeeds, while "Generate Scene" is unavailable (and direct API call returns `403 AI_CAPABILITY_DISABLED`).
4. Illustrator generates a neo-Tokyo alleyway background in **Visual Studio** (allowed), draws characters manually, uploads them, composes pages in **Manga Pages**.
5. Editor leaves anchored review comments on Scene 3 and Panel 2, approves Chapter 1 for export.

### Journey 4 — Real-Time Collaboration & Safe Role Revocation
1. Owner and Writer both open Chapter 1 / Scene 1 in **Story Studio**.
2. Live presence avatars appear in the top bar and inside the scene tree; collaborator caret and name chip update in real time via Yjs + Socket.IO.
3. Both type in different paragraphs simultaneously → CRDT merges cleanly with zero overwrites.
4. Owner opens **Collaboration Studio** and downgrades Writer to **Viewer** → Redis event immediately updates the Writer's active socket permissions and locks editor to read-only.

### Journey 5 — AI Service Outage Graceful Degradation
1. FastAPI / Ollama / ComfyUI goes offline.
2. Circuit breaker trips → top status displays subtle amber *"AI Engine Offline — manual studio unaffected"*.
3. Creators continue writing, collaborating, managing characters, uploading assets, arranging manga panels, and exporting PDFs with zero interruptions.
4. AI generation button explains service unavailability and offers retry when back online — no frozen spinners or corrupted jobs.

### Journey 6 — Mode Transition Mid-Project
1. Owner goes to **Project Settings → Creation Mode**, switches from **AI Assistance** to **Creator Mode**.
2. Confirmation dialog explains: existing canon is preserved, pending AI jobs will be cancelled, change is audited.
3. Owner confirms → backend logs `audit_logs`, transitions queued jobs to `CANCELLED`, flags in-flight workers `CANCEL_REQUESTED`, updates UI badges across all connected collaborators immediately via Socket.IO.
