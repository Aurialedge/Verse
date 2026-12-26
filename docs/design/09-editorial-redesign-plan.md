# 09 — VERSE Creative Redesign Plan: *The Unfolding Manuscript*

> **Creative Concept:** *A blank folded manga manuscript unfolds continuously under the visitor's scroll — accumulating worlds, character sheets, storyboard panels, collaborator annotations, and finally resolving into a finished inked manga page.*

---

## 1. Honest Audit: Why v1 Felt Generic & AI-Generated

| v1 Pattern | Why It Felt Generic | Redesign Replacement |
|---|---|---|
| `#0B0B0F` dark slate + `#7C5CFF` electric violet | The default cliché palette of every AI SaaS starter in 2024–2026 | **Sumi ink (`#0D0C0B`), warm B4 manuscript paper (`#F2ECE1`), graphite (`#4D4944`), and vermilion hanko red (`#C63A2A`)** |
| Square `studio-grid` CSS background | Ubiquitous SaaS hero wallpaper | **Physical darkroom desk vignette + subtle SVG paper grain + authentic mangaka crop/registration marks (トンボ / tonbo)** |
| Stacked rounded cards (`rounded-[12px] border`) | Feels like a Tailwind admin template | **Sharp editorial framing (`2px`–`4px` print corners), hairline print rules, zero gratuitous card chrome** |
| Unconnected static sections (Hero → 3-Mode Box → 4-Card Row → 3-Cover Grid) | Reads like a feature checklist instead of a creative experience | **One continuous pinned scroll stage (`~580vh`) where a single physical 2.5D folded manuscript unfolds across 6 cinematic Acts** |
| Generic `Space Grotesk` + violet pill buttons | Safe SaaS typography | **Editorial triad: `Shippori Mincho` (classic Japanese literary serif display) + `Inter` (clean studio UI) + `JetBrains Mono` (print folio / crop coordinates / page numbers)** |

---

## 2. Visual Direction & Color System

Inspired by **classic Japanese art-book typography, physical B4 manga manuscript stock (原稿用紙), wooden drafting desks, sumi ink, and vermilion editor stamps (朱印 / hanko)**.

### Core Palette
- **Desk Void / Ink Stage (`--ink-void`)**: `#0E0D0C` *(deep warm charcoal-black drafting void, never sterile blue-black)*
- **Charcoal Surface (`--ink-surface`)**: `#171614`
- **Paper White (`--paper`)**: `#F2ECE1` *(warm uncoated B4 cotton stock)*
- **Paper Highlight (`--paper-bright`)**: `#FBF8F1`
- **Paper Fold Shadow (`--paper-shade`)**: `#D8CEBE`
- **Sumi Ink (`--ink`)**: `#161412`
- **Graphite (`--graphite`)**: `#5A554E`
- **Draft Blue / Non-Photo Pencil (`--pencil-blue`)**: `#5E7EA1` *(authentic mangaka layout underdrawing)*
- **Vermilion Accent (`--vermilion`)**: `#C63A2A` *(used sparingly — hanko seal, editor margin marks, active CTA, focal punctuation)*
- **Light Theme (Editorial Paper Studio)**: Warm paper backdrop `#F4EFE6`, ink text `#161412`, hairline ink rules `rgba(22,20,18,0.12)`, vermilion `#B83223`.

---

## 3. Typography System

- **Display / Editorial Serif**: `Shippori Mincho` (`400`, `500`, `600`, `700`) — evocative, crisp literary authority matching Japanese print monographs and manga tankōbon colophons.
- **UI & Narrative Body**: `Inter` (`400`, `500`, `600`).
- **Print Metadata / Folios / Crop Specs**: `JetBrains Mono` (`400`, `500`) — `ACT 01 / 06`, `B4 · 257×364mm`, `600 DPI`.
- **Japanese Editorial Accents**: Authentic tiny typographic glyphs (`原稿`, `人物`, `世界`, `構成`, `協作`, `完`) integrated subtly as margin colophons — zero emoji, zero noisy decorative clutter.

---

## 4. Physical Paper Geometry & 6-Act Scroll Storyboard

Rather than fragile, heavy WebGL geometry that looks plastic or slows laptops down, the centerpiece is an **ultra-crisp 2.5D layered CSS 3D + SVG + high-res ink-art folded folio** (`perspective: 1800px`, `transform-style: preserve-3d`), composed of **4 hinged physical leaves**:

- **Left Wing (`leaf-left`)** — hinged on its right edge (`transform-origin: right center`), folds inward like a gatefold jacket.
- **Top Flap (`leaf-top`)** — hinged on its bottom edge (`transform-origin: center bottom`), folds down like a folded letter/signature.
- **Center Spine (`leaf-center`)** — primary B4 manuscript sheet with subtle deckle/paper-grain texture, bleed/safe-area crop marks (`tonbo`), and dynamic inner cast shadows.
- **Right Wing (`leaf-right`)** — hinged on its left edge (`transform-origin: left center`), completes the full unfolded spread.

Each hinge responds smoothly to **GSAP ScrollTrigger (`scrub: 0.7`)**, while mouse position drives a subtle parallax tilt (`±4deg` rotateX/Y) on desktop.

| Act | Scroll Range | Physical Paper State | Layer Content Reveal | Copy & Emotional Beat |
|---|---|---|---|---|
| **Act 1 — The Beginning** | `0% – 15%` | Tightly folded rectangular folio (`left: 168deg`, `right: -168deg`, `top: -158deg`), tilted at poetic angle in dramatic dark desk spotlight | Crisp embossed blind-debossed `VERSE` colophon & subtle vermilion hanko stamp on the outer folded jacket | *"Every universe begins with a blank page."* · CTAs: `Enter VERSE` / `Explore the experience` |
| **Act 2 — Worlds Unfold** | `15% – 34%` | **Top Flap unfolds open (`0deg`)**; paper scales slightly closer; outer shadows soften | Sumi-ink cartography, ruined citadel elevation, timeline ticks, and world rule notes ink onto the upper leaf (`act2-world-map.jpg`) | *"Before the story, there is a world."* |
| **Act 3 — Characters Emerge** | `34% – 53%` | **Left Wing swings open (`0deg`)**; lighting pivots across the crease | Authentic manga character turnaround & expression model sheet (`act3-character-sheet.jpg`) + hairline personality/ability margin callouts | *"Every universe needs someone to live in it."* |
| **Act 4 — Stories Take Shape** | `53% – 70%` | **Right Wing swings open (`0deg`)** — now a full grand triptych manuscript | Classic mangaka *name* rough storyboard pencils (`act4-storyboard-name.jpg`) with non-photo blue grid lines, panel numbering (`01–04`), and arc-to-scene structure notes | *"Every story deserves to be told."* |
| **Act 5 — Creation Is Better Together** | `70% – 85%` | Manuscript flattens slightly to crisp overhead drafting angle (`rotateX: 2deg`, `scale: 1.02`) | **Editor & collaborator margin layer**: vermilion red-pen proof marks, hand-drawn arrow notes, role tags (`WRITER`, `ILLUSTRATOR`, `EDITOR`), and live presence cursors glide onto the margins | *"Great stories are rarely created alone."* |
| **Act 6 — The Final Reveal** | `85% – 100%` | Camera pushes smoothly into the center B4 sheet; wings softly settle into matte backdrop; finished ink replaces rough pencils | **Completed museum-grade manga page** (`act6-final-manga-page.jpg`) with **crisp live vector speech bubbles & dialogue text fading in cleanly** + subtle vermilion stamp | *"Your imagination. Your universe. Your manga."* · CTA: `Create your first universe.` |

### Below the Scroll Narrative (Compact Editorial Epilogue)
A razor-clean, restrained **Creation Modes Ledger** (hairline table/index, zero SaaS cards!) allowing visitors to toggle `CREATOR MODE`, `LIMITED AI`, and `AI ASSISTANCE` and inspect the 9 backend-enforced policy toggles — followed by a quiet typographic colophon footer.

---

## 5. Motion, Accessibility & Performance Architecture

- **GSAP + ScrollTrigger**: Registered once client-side inside `gsap.context()` so React Strict Mode cleans up flawlessly with zero leaks.
- **Compositor-only transforms**: Strictly animate `transform`, `opacity`, and subtle `clip-path` — zero layout thrashing (`top`/`left`/`width`/`height` untouched during scrub).
- **Reduced Motion (`prefers-reduced-motion: reduce`)**: Automatically skips scroll-pinning transforms and presents all 6 Acts as an elegant, legible, calm vertical editorial essay showing the full artwork sequence cleanly.
- **Mobile (`< 768px`)**: Adapts the folded triptych into a vertically hinged origami sheet with clean single-column editorial captions so copy never collides with artwork or overflows.
- **Keyboard Accessibility**: All Act triggers, CTAs, and mode tabs remain standard focusable DOM elements with vermilion focus rings.

---

## 6. Continuity Across the Application

To make the entire product unmistakably **VERSE** (not a gorgeous landing page stapled onto a purple SaaS dashboard):
- Update `globals.css` design tokens globally to **Sumi Ink, Warm B4 Paper, Graphite, and Vermilion**.
- Refine `VerseLogo` to include the iconic crisp square vermilion hanko dot (`朱印`) beside the geometric ink mark.
- Refine `Dashboard`, `AuthShell`, `Wizard`, `WorkspaceShell`, and `Settings` so they share the exact **editorial monograph + drafting desk** DNA: sharper `4px–8px` print corners, warm ivory/ink typography, subtle book-spine hover lifts on manga volumes, vermilion active indicators, and restrained hairline borders — zero purple gradients anywhere!

---

## 7. Component Architecture

```text
apps/web/src/features/landing/
├── manuscript-experience.tsx     # Main GSAP ScrollTrigger pinned 6-act controller + fallback
├── manuscript-folio.tsx          # The continuous 2.5D hinged 4-leaf folded paper object
├── manuscript-annotations.tsx    # Act 5 collaborator red-pen marks, cursors & review stamps
├── manuscript-final-dialogue.tsx # Act 6 live crisp SVG/HTML speech bubbles & lettering
├── creation-modes-ledger.tsx     # Clean editorial hairline index for the 3 AI creation modes
└── paper-grain.tsx               # Lightweight SVG feTurbulence paper texture & crop marks
```
