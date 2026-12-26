# 03 — VERSE UI/UX Design System

> **Direction:** Precision Creative Studio — dark-first layered charcoal with warm-white typography and refined electric violet/indigo accents, inspired by the craft of Figma, Linear, Notion, Milanote, and Procreate.  
> **Themes:** Dark (default) + Sophisticated Editorial Light.  
> **Status:** Phase 0 — Awaiting Approval (No Implementation Started)

---

## 1. Visual Identity Principles

- **Layered tonal depth over heavy borders**: Panels separate through subtle background shifts (`#0B0B0F` → `#121218` → `#191922`) and `1px` hairlines (`7%` alpha).
- **Quiet chrome, vibrant artwork**: UI stays calm charcoal/neutral so manga covers, character art, ink panels, and active collaboration cursors command attention.
- **Zero generic SaaS clichés**: No rainbow gradients, no emoji navigation icons, no random pill cards everywhere, no giant hollow hero whitespace.
- **Purposeful motion**: Fast, crisp microinteractions (`140–220ms`) that make editing feel tactile without slowing down keyboard or canvas workflows.

---

## 2. Color Tokens (CSS Custom Properties)

### Surfaces & Borders

| Token | Dark Theme (Default) | Light Theme | Usage |
|---|---|---|---|
| `--bg-canvas` | `#0B0B0F` | `#F7F7F9` | Global viewport backdrop, Konva desk |
| `--bg-surface` | `#121218` | `#FFFFFF` | Sidebars, primary cards, editor sheet |
| `--bg-elevated` | `#191922` | `#F2F2F6` | Toolbars, dialogs, dropdowns, active items |
| `--bg-subtle` | `#21212D` | `#E8E8EF` | Input fills, hover states, muted chips |
| `--bg-paper` | `#16161E` | `#FFFFFF` | Story Studio writing surface |
| `--border-hairline` | `rgba(255,255,255,0.07)` | `rgba(17,17,26,0.09)` | Panel dividers, subtle card outlines |
| `--border-default` | `rgba(255,255,255,0.11)` | `rgba(17,17,26,0.13)` | Inputs, inactive buttons |
| `--border-strong` | `rgba(255,255,255,0.18)` | `rgba(17,17,26,0.22)` | Focus rings, selected panel borders |

### Typography Colors

| Token | Dark Theme | Light Theme | Contrast on Surface |
|---|---|---|---|
| `--text-primary` | `#F3F2EE` *(warm white)* | `#13131A` | ≥ 14:1 (AAA) |
| `--text-secondary` | `#A1A2B3` *(cool grey)* | `#525365` | ≥ 6.5:1 (AA+) |
| `--text-muted` | `#6F7082` | `#747589` | ≥ 4.5:1 (AA on elevated) |
| `--text-inverse` | `#0E0E14` | `#F9F9FB` | Solid button labels |

### Brand Accents & Semantic Tokens

| Token | Dark Theme | Light Theme | Usage |
|---|---|---|---|
| `--accent-primary` | `#7C5CFF` *(electric violet)* | `#6741F5` | Primary CTA, active nav indicator, selection |
| `--accent-primary-hover` | `#9176FF` | `#5530DE` | Hover / pressed state |
| `--accent-indigo` | `#5B6EF5` *(muted indigo)* | `#4A5BD8` | Secondary accent, focus ring |
| `--accent-soft` | `rgba(124,92,255,0.14)` | `rgba(103,65,245,0.10)` | Active rows, subtle highlights |
| `--mode-creator` | `#3FB984` *(muted emerald)* | `#1B8257` | Creator Mode badge, Saved/Approved |
| `--mode-creator-soft` | `rgba(63,185,132,0.13)` | `rgba(27,130,87,0.10)` | Creator badge surface |
| `--mode-ai` | `#8F73FF` *(studio violet)* | `#6741F5` | AI Assistance Mode badge |
| `--mode-ai-soft` | `rgba(143,115,255,0.14)` | `rgba(103,65,245,0.10)` | AI badge surface |
| `--mode-limited` | `#E3A94B` *(warm amber)* | `#A86E10` | Limited AI Mode, Pending Review, Warnings |
| `--mode-limited-soft` | `rgba(227,169,75,0.14)` | `rgba(168,110,16,0.10)` | Limited AI badge surface |
| `--status-danger` | `#E25B67` *(muted crimson)* | `#C13745` | Delete, errors, Rejected, offline error |
| `--status-info` | `#5B9CF5` | `#2563EB` | Syncing, info notices |

### Collaborator Presence Palette
Fixed high-contrast hues assigned deterministically per collaborator inside a project:
`#7C5CFF` (Violet), `#3FB984` (Emerald), `#E3A94B` (Amber), `#5B9CF5` (Blue), `#E07A9A` (Rose), `#48B8C7` (Teal).

---

## 3. Typography System

### Font Families
- **Display & Headings (`--font-display`)**: `Space Grotesk` (`500`, `600`, `700`) — tight architectural editorial voice.
- **UI & Long-form (`--font-sans`)**: `Inter` (`400`, `500`, `600`) — high legibility, `tabular-nums` for page numbers, timestamps, storage quotas, and version counters.
- **Monospace (`--font-mono`)**: `JetBrains Mono` (`400`, `500`) — keyboard shortcuts (`⌘K`), version tags (`v1.4`), job IDs, seeds.
- **Manga Lettering (`--font-manga-jp` / `--font-manga-comic`)**: `Noto Sans JP` + `Comic Neue` (scoped strictly to Manga Composer speech bubbles & SFX).

### Type Scale

| Role | Font | Size / Line-Height | Weight | Tracking |
|---|---|---|---|---|
| Hero Display | Space Grotesk | `clamp(2.5rem, 5vw, 4.25rem) / 1.04` | 600–700 | `-0.035em` |
| Page Title (`H1`) | Space Grotesk | `1.75rem (28px) / 1.18` | 600 | `-0.025em` |
| Section Heading (`H2`) | Space Grotesk | `1.25rem (20px) / 1.28` | 600 | `-0.02em` |
| Card / Panel Title (`H3`) | Inter | `0.9375rem (15px) / 1.35` | 600 | `-0.01em` |
| Body (UI) | Inter | `0.875rem (14px) / 1.5` | 400 | `0` |
| Story Prose (Editor) | Inter | `1rem (16px) / 1.75` | 400 | `0` (max-width `68ch`) |
| Small / Meta | Inter | `0.75rem (12px) / 1.4` | 500 | `0.01em` |
| Micro / Overline | JetBrains Mono | `0.6875rem (11px) / 1.2` | 500 | `0.06em` uppercase |

---

## 4. Spacing, Layout Grid & Geometry

- **Base grid**: `4px` (`0.25rem`).
- **Workspace chrome**:
  - Top Studio Bar height: `48px` (`h-12`).
  - Left Project Sidebar: `236px` expanded, `60px` icon-collapsed (tablet), slide-over drawer (mobile).
  - Story Tree / Asset Rail: `260px`–`280px` resizable/collapsible.
  - Contextual Inspector (Right): `300px`–`320px`.
  - Marketing container max-width: `1200px`; Dashboard container: `1360px`.
- **Border Radius**:
  - Controls / inputs / badges: `6px` (`rounded-md`).
  - Cards / panels / frames: `10px` (`rounded-[10px]`).
  - Modals / feature showcases: `14px` (`rounded-[14px]`).
  - Avatars / status dots: `9999px` (`rounded-full`).
- **Elevation**:
  - Flat tonal layering for primary surfaces (`shadow-none`).
  - Floating toolbars / popovers / command palette: `0 12px 32px -8px rgba(0,0,0,0.45), 0 0 0 1px var(--border-default)`.
- **Responsive Breakpoints**:
  - `sm` `640px`, `md` `768px`, `lg` `1024px`, `xl` `1280px`, `2xl` `1536px`.
  - On `<1024px`, Manga Composer & Story Studio collapse secondary rails into bottom/side sheets so the main editor remains focused and usable.

---

## 5. Motion & Interaction System

- **Easing curve**: `cubic-bezier(0.22, 1, 0.36, 1)` (refined architectural deceleration).
- **Durations**:
  - Micro (hover, press, focus, toggle): `120ms`.
  - Structural (tabs, dropdowns, accordion, inspector slide): `180ms`–`220ms`.
  - Entrance (route reveal, hero stagger): `320ms`–`420ms`.
  - Canvas drag / resize / zoom: `0ms` (instant, zero latency).
- **Reduced Motion**: Wrap app in `<MotionConfig reducedMotion="user">`.
- **Active Tab Indicators**: Shared `layoutId` underline/pill highlight across workspace tabs and creation mode switchers.

---

## 6. Component Architecture

### A. Primitive UI Layer (`components/ui/` — shadcn/ui + Radix)
`Button` (primary, secondary, ghost, outline, danger, icon), `Input`, `Textarea`, `Select`, `Switch`, `Checkbox`, `RadioGroup`, `Slider`, `Tabs`, `Badge`, `Avatar`, `Tooltip`, `Popover`, `DropdownMenu`, `Dialog`, `Sheet`, `ScrollArea`, `Separator`, `Skeleton`, `Command`, `Progress`, `Sonner Toast`.

### B. VERSE Domain Components (`components/verse/`)

| Component | Purpose |
|---|---|
| `VerseLogo` | Crisp geometric monogram + wordmark (monochrome & accent variants) |
| `ThemeToggle` | Seamless Dark / Light / System switcher |
| `CreationModeBadge` | Compact always-visible pill (`CREATOR`, `AI ASSISTANCE`, `LIMITED AI`) with tooltip explaining active policy |
| `CreationModeCard` | Large selectable card for Wizard & Landing Page showing capabilities & control philosophy |
| `AiCapabilityMatrix` | 9-row structured toggle list (auto-locked in Creator, customizable in Limited AI, active in AI Assistance) |
| `WorkspaceShell` | Persistent Top Bar + Collapsible Sidebar + Inspector Slot + Mobile Drawer |
| `CommandPalette` | `⌘K` quick jump across projects, chapters, scenes, characters, pages, commands |
| `PresenceAvatarStack` | Overlapping collaborator avatars w/ colored active rings & live tooltip |
| `AutosaveIndicator` | Subtle status chip: `Saved`, `Saving…`, `Syncing`, `Offline — queued`, `Conflict` |
| `AiOfflineBanner` | Non-intrusive amber notice when AI engine circuit breaker is open |
| `ApprovalQueueBanner` | Contextual bar alerting creators to pending AI drafts requiring review |
| `VersionHistoryDrawer` | Timeline of immutable snapshots with preview & one-click restore |
| `CommentThreadPanel` | Anchored review threads (Open/Resolved), mentions, reply box |
| `MangaCoverCard` | Project card with crisp `3:4` manga cover art, mode badge, role, hover actions |
| `MangaPanelFrame` | Ink-bordered stylized manga preview component for landing & overview |
| `EmptyState` | Focused illustration + crisp copy + single primary action |
| `ConfirmDialog` | Destructive/mode-change confirmation with optional typed-name safeguard |
| `ErrorBoundary` | Graceful route/module recovery UI with retry button |

---

## 7. Interaction Patterns & Keyboard Shortcuts

| Shortcut | Context | Action |
|---|---|---|
| `⌘K` / `Ctrl+K` | Global | Open Command Palette |
| `⌘B` / `Ctrl+B` | Workspace | Toggle left navigation sidebar |
| `⌘\` / `Ctrl+\` | Story / Composer | Toggle right inspector drawer |
| `⌘⇧F` / `Ctrl+Shift+F` | Story Studio | Toggle distraction-free Focus Mode |
| `⌘S` / `Ctrl+S` | Story / Composer | Force immediate save snapshot |
| `⌘Z` / `Ctrl+Z` | Story / Composer | Undo |
| `⌘⇧Z` / `Ctrl+Shift+Z` | Story / Composer | Redo |
| `V` / `P` / `T` / `H` | Manga Composer | Select / Panel / Speech Bubble / Hand-Pan tool |
| `Delete` / `Backspace` | Manga Composer | Remove selected element (with Undo support) |
| `+` / `-` / `0` | Manga Composer | Zoom in / Zoom out / Fit page to viewport |
| `Esc` | Global | Close modal/palette/selection |

### Accessibility Baseline (WCAG 2.1 AA)
- All interactive elements keyboard-focusable with visible `2px` violet focus ring (`focus-visible`).
- Minimum `4.5:1` contrast for body/meta copy; `3:1` for large text & UI control borders.
- Semantic HTML landmarks (`header`, `nav`, `main`, `aside`), `aria-label` on icon-only controls, `aria-live="polite"` for autosave and toast updates.
- Never convey state by color alone — Creation Modes, review statuses, and errors always pair color with icon + text label.
