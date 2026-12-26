"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Globe2,
  Layers,
  LayoutGrid,
  Lock,
  PenTool,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
} from "lucide-react";
import type { CreationMode } from "@verse/shared-types";
import { DEFAULT_CAPABILITIES_BY_MODE } from "@verse/shared-types";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";
import {
  CREATION_MODE_META,
  CreationModeBadge,
} from "@/components/verse/creation-mode-badge";
import { AiCapabilityMatrix } from "@/components/verse/ai-capability-matrix";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MODES: CreationMode[] = ["CREATOR", "AI_ASSISTANCE", "LIMITED_AI"];

const WORKFLOW_STEPS = [
  {
    index: "01",
    title: "Build the universe",
    description:
      "Structure worlds, rules, power systems, factions, timelines, and lore entries in relational records — never lost in chat history.",
    icon: Globe2,
  },
  {
    index: "02",
    title: "Develop cast & arcs",
    description:
      "Track character appearances, motivations, relationships, and approved visual references connected directly to story arcs.",
    icon: Users,
  },
  {
    index: "03",
    title: "Write chapters collaboratively",
    description:
      "Draft scenes and dialogue with real-time CRDT sync, version snapshots, anchored review comments, and optional AI drafting.",
    icon: BookOpen,
  },
  {
    index: "04",
    title: "Compose real manga pages",
    description:
      "Arrange panels on an interactive canvas with image cropping, editable speech bubbles, lettering styles, and clean PNG/PDF export.",
    icon: LayoutGrid,
  },
];

const SHOWCASE_WORKS = [
  {
    id: "prj-neon-reverie",
    title: "Neon Reverie",
    genre: "Sci-Fi Noir",
    mode: "LIMITED_AI" as CreationMode,
    stats: "7 Chapters · 42 Pages · 3 Creators",
    summary: "Backgrounds & continuity checks assisted. Writing and panel art kept human.",
    image: "/images/cover-neon-reverie.jpg",
  },
  {
    id: "prj-ashen-crown",
    title: "Ashen Crown",
    genre: "Dark Fantasy",
    mode: "AI_ASSISTANCE" as CreationMode,
    stats: "12 Chapters · 76 Pages · 2 Creators",
    summary: "Active narrative & visual co-creation with strict human approval on every draft.",
    image: "/images/cover-ashen-crown.jpg",
  },
  {
    id: "prj-glass-harbor",
    title: "Glass Harbor",
    genre: "Slice of Life",
    mode: "CREATOR" as CreationMode,
    stats: "4 Chapters · 28 Pages · Solo Author",
    summary: "100% manual authorship. Every AI endpoint is disabled at the backend policy layer.",
    image: "/images/cover-glass-harbor.jpg",
  },
];

const ROLE_CARDS = [
  { role: "Owner", desc: "Full studio control, creation mode policy, ownership" },
  { role: "Admin", desc: "Team management, invitations, project configuration" },
  { role: "Writer", desc: "Arcs, chapters, scenes, dialogue, lore & story drafts" },
  { role: "Illustrator", desc: "Character sheets, assets, backgrounds & panel composition" },
  { role: "Editor", desc: "Review threads, continuity checks & chapter approval" },
  { role: "Viewer", desc: "Clean read-only access for publishers and beta readers" },
];

export default function LandingPage() {
  const [selectedMode, setSelectedMode] =
    React.useState<CreationMode>("LIMITED_AI");
  const [demoCaps, setDemoCaps] = React.useState(
    DEFAULT_CAPABILITIES_BY_MODE.LIMITED_AI
  );

  const activeMeta = CREATION_MODE_META[selectedMode];

  return (
    <div className="min-h-screen bg-canvas text-fg">
      {/* Top Editorial Navigation */}
      <header className="sticky top-0 z-40 h-16 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-5 lg:px-8">
          <Link href="/" className="hover:opacity-90 transition-opacity">
            <VerseLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-fg-secondary">
            <a href="#modes" className="hover:text-fg transition-colors">
              Creation Modes
            </a>
            <a href="#workflow" className="hover:text-fg transition-colors">
              Workflow
            </a>
            <a href="#worlds" className="hover:text-fg transition-colors">
              Showcase
            </a>
            <a href="#collaboration" className="hover:text-fg transition-colors">
              Collaboration
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/login">Log in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/dashboard">
                Open Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 studio-grid opacity-45 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="relative mx-auto max-w-[1200px] px-5 pt-10 pb-16 lg:px-8 lg:pt-14 lg:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-4xl"
          >
            <div className="inline-flex items-center gap-2 rounded-md border border-line-default bg-surface px-2.5 py-1 text-xs text-fg-secondary mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span className="font-mono text-[11px] uppercase tracking-[0.06em]">
                Collaborative Manga Creation Platform
              </span>
            </div>

            <h1 className="font-display text-[clamp(2.25rem,4.7vw,3.95rem)] font-semibold leading-[1.05] tracking-[-0.035em] text-fg">
              Your imagination.
              <br />
              Your universe.{" "}
              <span className="text-accent whitespace-nowrap">Your manga.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-sm sm:text-base leading-relaxed text-fg-secondary">
              One structured creative studio for fictional worlds, characters,
              chapters, illustrations, and panel composition — with real-time
              collaboration and three creator-controlled AI modes enforced at
              the backend.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button size="lg" asChild>
                <Link href="/projects/new">
                  Create your universe
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="secondary" size="lg" asChild>
                <Link href="/dashboard">Explore live workspace</Link>
              </Button>
              <span className="ml-1 font-mono text-[11px] text-fg-muted">
                Creator · AI Assist · Limited AI
              </span>
            </div>
          </motion.div>

          {/* Hero Framed Manga Spread Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="mt-10 overflow-hidden rounded-[14px] border border-line-default bg-surface shadow-[0_32px_80px_-24px_rgba(0,0,0,0.65)]"
          >
            {/* Studio Window Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-elevated px-4 py-2.5">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-fg-muted/35" />
                  <span className="h-2.5 w-2.5 rounded-full bg-fg-muted/35" />
                  <span className="h-2.5 w-2.5 rounded-full bg-fg-muted/35" />
                </div>
                <span className="h-4 w-px bg-line-default" />
                <span className="font-mono text-[11px] text-fg-secondary">
                  Neon Reverie / Ch. 07 · Rain Over Ward 9
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <CreationModeBadge mode="LIMITED_AI" compact overlay />
                <div className="hidden sm:flex items-center -space-x-1.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-elevated bg-[#7C5CFF] text-[9px] font-semibold text-white">
                    RT
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-elevated bg-[#3FB984] text-[9px] font-semibold text-white">
                    HS
                  </span>
                </div>
                <span className="font-mono text-[10px] text-creator hidden sm:inline">
                  ● Synced
                </span>
              </div>
            </div>

            <div className="relative w-full overflow-hidden bg-[#0E0E13]">
              <div className="relative aspect-[16/9] sm:aspect-[16/8.6] w-full overflow-hidden">
                <img
                  src="/images/hero-manga-spread.jpg"
                  alt="VERSE Manga Composer editorial spread preview"
                  className="h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/15 hidden sm:block" />
              </div>

              {/* Studio Callout — stacked cleanly under art on mobile, floating overlay on desktop */}
              <div className="flex flex-wrap items-center sm:items-end justify-between gap-3 border-t border-line bg-elevated px-4 py-3 sm:border-0 sm:bg-transparent sm:p-0 sm:absolute sm:bottom-4 sm:left-4 sm:right-4">
                <div className="sm:rounded-lg sm:border sm:border-white/15 sm:bg-black/72 sm:px-3.5 sm:py-2.5 sm:backdrop-blur-md">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-accent sm:text-[#A896FF]">
                    Manga Composer · Page 14 of 22 (RTL)
                  </p>
                  <p className="mt-0.5 text-xs text-fg-secondary sm:text-white/90">
                    Structured panel geometry · Editable speech bubbles · Human-approved ink
                  </p>
                </div>
                <div className="hidden md:flex items-center gap-2 rounded-lg border border-white/15 bg-black/72 px-3 py-2 text-[11px] text-white/85 backdrop-blur-md">
                  <Layers className="h-3.5 w-3.5 text-[#A896FF]" />
                  <span>4 Panels</span>
                  <span className="text-white/30">·</span>
                  <span>6 Speech Layers</span>
                  <span className="text-white/30">·</span>
                  <span className="text-[#3FB984]">Print Ready</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Three Creation Modes Interactive Section */}
      <section id="modes" className="border-b border-line py-20 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent mb-3">
                01 · Creation Governance
              </p>
              <h2 className="font-display text-3xl lg:text-[38px] font-semibold tracking-[-0.025em] leading-[1.1]">
                Three modes. Zero ambiguity.
              </h2>
              <p className="mt-3 text-sm lg:text-[15px] text-fg-secondary leading-relaxed">
                AI participation is a project-level architectural policy, not a
                cosmetic toggle. Try switching modes below to inspect the exact
                capabilities enforced by our backend policy gateway.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-line-default bg-surface p-1">
              {MODES.map((mode) => {
                const meta = CREATION_MODE_META[mode];
                const active = selectedMode === mode;
                const Icon =
                  mode === "CREATOR"
                    ? PenTool
                    : mode === "AI_ASSISTANCE"
                      ? Sparkles
                      : SlidersHorizontal;
                return (
                  <button
                    key={mode}
                    onClick={() => setSelectedMode(mode)}
                    className={cn(
                      "relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      active ? "text-fg" : "text-fg-secondary hover:text-fg"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="landing-mode-pill"
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-md bg-elevated border border-line-default"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* Selected Mode Summary */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-[12px] border border-line-default bg-surface p-6">
                <CreationModeBadge mode={selectedMode} />
                <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em]">
                  {activeMeta.label}
                </h3>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.06em] text-fg-muted">
                  {activeMeta.tagline}
                </p>
                <p className="mt-4 text-sm text-fg-secondary leading-relaxed">
                  {activeMeta.description}
                </p>

                <ul className="mt-6 space-y-2.5 text-xs text-fg-secondary">
                  <li className="flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 text-creator shrink-0 mt-0.5" />
                    <span>Enforced on every REST, WebSocket, and worker call.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Lock className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                    <span>Mode changes are audited and never delete existing canon.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-limited shrink-0 mt-0.5" />
                    <span>Generated outputs land in review queue — never overwrite text.</span>
                  </li>
                </ul>

                <Button asChild className="mt-6 w-full">
                  <Link href={`/projects/new?mode=${selectedMode}`}>
                    Start a {activeMeta.shortLabel} project
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Live Interactive 9-Capability Matrix */}
            <div className="lg:col-span-7">
              <AiCapabilityMatrix
                mode={selectedMode}
                value={demoCaps}
                onChange={setDemoCaps}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="border-b border-line py-20 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent mb-3">
              02 · Connected Pipeline
            </p>
            <h2 className="font-display text-3xl lg:text-[38px] font-semibold tracking-[-0.025em] leading-[1.1]">
              Built for real manga production, not random prompts.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.index}
                  className="group rounded-[12px] border border-line bg-surface p-6 transition-colors hover:border-line-strong hover:bg-elevated/60"
                >
                  <div className="flex items-center justify-between mb-5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-default bg-elevated text-accent">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-[11px] text-fg-muted">
                      {step.index}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold tracking-[-0.015em]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-fg-secondary">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sample Manga Worlds Showcase */}
      <section id="worlds" className="border-b border-line py-20 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-12">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent mb-3">
                03 · Inside VERSE
              </p>
              <h2 className="font-display text-3xl lg:text-[38px] font-semibold tracking-[-0.025em] leading-[1.1]">
                Distinct genres. Distinct creative policies.
              </h2>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard">
                Open demo workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {SHOWCASE_WORKS.map((work) => (
              <Link
                key={work.id}
                href={`/projects/${work.id}`}
                className="group overflow-hidden rounded-[12px] border border-line bg-surface transition-all hover:border-line-strong"
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-elevated">
                  <img
                    src={work.image}
                    alt={`${work.title} manga cover`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <div className="absolute top-3 left-3">
                    <CreationModeBadge mode={work.mode} compact overlay />
                  </div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/70">
                      {work.genre}
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-white tracking-[-0.02em]">
                      {work.title}
                    </h3>
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-xs text-fg-secondary leading-relaxed">
                    {work.summary}
                  </p>
                  <p className="mt-3 font-mono text-[11px] text-fg-muted">
                    {work.stats}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Collaboration Section */}
      <section id="collaboration" className="border-b border-line py-20 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent mb-3">
                04 · Real-Time Collaboration
              </p>
              <h2 className="font-display text-3xl lg:text-[38px] font-semibold tracking-[-0.025em] leading-[1.1]">
                Built for solo authors and full creative teams.
              </h2>
              <p className="mt-4 text-sm lg:text-[15px] text-fg-secondary leading-relaxed">
                Invite writers, illustrators, editors, and beta readers into the
                same universe with granular project-scoped RBAC, live Yjs CRDT
                editing, presence indicators, and anchored review threads.
              </p>
              <div className="mt-6 flex items-center gap-6 text-xs text-fg-secondary">
                <div>
                  <p className="font-display text-xl font-semibold text-fg">
                    CRDT
                  </p>
                  <p className="text-fg-muted">No silent overwrites</p>
                </div>
                <span className="h-8 w-px bg-line-default" />
                <div>
                  <p className="font-display text-xl font-semibold text-fg">
                    6 Roles
                  </p>
                  <p className="text-fg-muted">Backend-enforced RBAC</p>
                </div>
                <span className="h-8 w-px bg-line-default" />
                <div>
                  <p className="font-display text-xl font-semibold text-fg">
                    Audited
                  </p>
                  <p className="text-fg-muted">Policy & version logs</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid gap-3 sm:grid-cols-2">
              {ROLE_CARDS.map((r) => (
                <div
                  key={r.role}
                  className="rounded-[10px] border border-line bg-surface p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold text-fg">
                      {r.role}
                    </span>
                    <span className="h-1.5 w-1.5 rounded-full bg-accent/80" />
                  </div>
                  <p className="mt-1.5 text-xs text-fg-secondary leading-relaxed">
                    {r.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="rounded-[16px] border border-line-default bg-surface p-8 sm:p-12 lg:p-16 text-center relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 manga-screentone text-fg opacity-[0.04]" />
            <div className="relative mx-auto max-w-xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-accent">
                VERSE Studio
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-fg">
                Ready to ink your first chapter?
              </h2>
              <p className="mt-3 text-sm text-fg-secondary">
                Create manually, co-create selectively, or direct a team inside
                one unified manga production studio.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button size="lg" asChild>
                  <Link href="/signup">
                    Create free workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="secondary" size="lg" asChild>
                  <Link href="/dashboard">Launch studio preview</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col sm:flex-row items-center justify-between gap-4 px-5 lg:px-8 text-xs text-fg-muted">
          <div className="flex items-center gap-3">
            <VerseLogo />
            <span>· Your imagination. Your universe. Your manga.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-fg transition-colors">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-fg transition-colors">
              Sign up
            </Link>
            <Link href="/dashboard" className="hover:text-fg transition-colors">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
