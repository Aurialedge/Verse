"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_CAPABILITIES_BY_MODE,
  type AiCapabilityMap,
  type CreationMode,
  type ReadingDirection,
} from "@verse/shared-types";
import { useVerseStore } from "@/stores/verse-store";
import { PROJECT_TEMPLATES } from "@/lib/seed-data";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";
import {
  CREATION_MODE_META,
  CreationModeBadge,
} from "@/components/verse/creation-mode-badge";
import { AiCapabilityMatrix } from "@/components/verse/ai-capability-matrix";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const GENRES = [
  "Sci-Fi Noir",
  "Dark Fantasy",
  "Shonen Action",
  "Drama",
  "Slice of Life",
  "Mystery",
  "Horror",
  "Cyberpunk",
  "Original",
];

const COVER_PRESETS = [
  { label: "Neon Reverie", url: "/images/cover-neon-reverie.jpg" },
  { label: "Ashen Crown", url: "/images/cover-ashen-crown.jpg" },
  { label: "Glass Harbor", url: "/images/cover-glass-harbor.jpg" },
  { label: "Ink Spread", url: "/images/hero-manga-spread.jpg" },
];

const STEPS = [
  { id: 1, label: "Project Identity" },
  { id: 2, label: "Creation Mode" },
  { id: 3, label: "AI Policy" },
  { id: 4, label: "Initial Universe" },
];

function WizardInner() {
  const router = useRouter();
  const params = useSearchParams();
  const createProject = useVerseStore((s) => s.createProject);

  const templateId = params.get("template");
  const modeParam = params.get("mode") as CreationMode | null;
  const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId);

  const [step, setStep] = React.useState(1);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [genre, setGenre] = React.useState(tpl?.genre ?? "Sci-Fi Noir");
  const [coverImage, setCoverImage] = React.useState(
    tpl?.coverImage ?? COVER_PRESETS[0].url
  );
  const [readingDirection, setReadingDirection] =
    React.useState<ReadingDirection>(tpl?.readingDirection ?? "RTL");
  const [creationMode, setCreationMode] = React.useState<CreationMode>(
    modeParam && ["CREATOR", "AI_ASSISTANCE", "LIMITED_AI"].includes(modeParam)
      ? modeParam
      : tpl?.suggestedMode ?? "LIMITED_AI"
  );
  const [aiCapabilities, setAiCapabilities] = React.useState<AiCapabilityMap>(
    DEFAULT_CAPABILITIES_BY_MODE[creationMode]
  );
  const [worldName, setWorldName] = React.useState(tpl?.defaultWorldName ?? "");
  const [worldSetting, setWorldSetting] = React.useState(
    tpl?.defaultWorldSetting ?? ""
  );

  const handleModeSelect = (mode: CreationMode) => {
    setCreationMode(mode);
    setAiCapabilities({ ...DEFAULT_CAPABILITIES_BY_MODE[mode] });
  };

  const canAdvance = step === 1 ? title.trim().length >= 2 : true;

  const handleCreate = () => {
    if (title.trim().length < 2) {
      setStep(1);
      toast.error("Please enter a project title first.");
      return;
    }
    const created = createProject({
      title: title.trim(),
      description:
        description.trim() ||
        `An original ${genre.toLowerCase()} manga series crafted inside VERSE.`,
      genre,
      coverImage,
      creationMode,
      readingDirection,
      aiCapabilities,
      worldName: worldName.trim(),
      worldSetting: worldSetting.trim(),
    });
    toast.success(`Created "${created.title}"`);
    router.push(`/projects/${created.id}`);
  };

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <header className="sticky top-0 z-30 h-14 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-4xl items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center gap-3">
            <VerseLogo />
            <span className="h-4 w-px bg-line-default" />
            <span className="text-xs text-fg-secondary">New Project</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard">Cancel</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-10">
        {/* Progress Stepper */}
        <ol className="flex items-center justify-between gap-2 mb-10 overflow-x-auto pb-2">
          {STEPS.map((s, idx) => {
            const done = step > s.id;
            const active = step === s.id;
            return (
              <React.Fragment key={s.id}>
                <li className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => (s.id < step || canAdvance) && setStep(s.id)}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-mono transition-colors cursor-pointer",
                      done
                        ? "border-creator bg-creator-soft text-creator"
                        : active
                          ? "border-accent bg-accent text-white"
                          : "border-line-default bg-surface text-fg-muted"
                    )}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : s.id}
                  </button>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      active ? "text-fg" : "text-fg-muted"
                    )}
                  >
                    {s.label}
                  </span>
                </li>
                {idx < STEPS.length - 1 && (
                  <span className="h-px flex-1 bg-line-default min-w-[20px]" />
                )}
              </React.Fragment>
            );
          })}
        </ol>

        {/* Step 1: Project Identity */}
        {step === 1 && (
          <div className="grid gap-8 md:grid-cols-12 items-start">
            <div className="md:col-span-8 rounded-[12px] border border-line bg-surface p-6 space-y-5">
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">
                  Name your manga project
                </h1>
                <p className="mt-1 text-xs text-fg-secondary">
                  Define the core identity, genre, and reading direction.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="title">Project title *</Label>
                <Input
                  id="title"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Echoes of Meridian"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Logline / premise</Label>
                <Textarea
                  id="description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="A concise premise describing the central conflict and atmosphere..."
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="genre">Genre</Label>
                  <select
                    id="genre"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    className="h-9 w-full rounded-md border border-line-default bg-surface px-3 text-sm text-fg focus:outline-none focus:border-accent"
                  >
                    {GENRES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>Reading direction</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["RTL", "LTR"] as ReadingDirection[]).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setReadingDirection(dir)}
                        className={cn(
                          "h-9 rounded-md border text-xs font-medium transition-colors cursor-pointer",
                          readingDirection === dir
                            ? "border-accent bg-accent-soft text-fg"
                            : "border-line-default bg-surface text-fg-secondary hover:text-fg"
                        )}
                      >
                        {dir === "RTL" ? "Manga (RTL)" : "Comic (LTR)"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Cover artwork preset</Label>
                <div className="grid grid-cols-4 gap-2.5">
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setCoverImage(preset.url)}
                      className={cn(
                        "relative aspect-[3/4] overflow-hidden rounded-md border transition-all cursor-pointer",
                        coverImage === preset.url
                          ? "border-accent ring-2 ring-accent/40"
                          : "border-line opacity-75 hover:opacity-100"
                      )}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Preview Card */}
            <div className="md:col-span-4 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
                Live Cover Preview
              </p>
              <div className="overflow-hidden rounded-[12px] border border-line-default bg-surface">
                <div className="relative aspect-[3/3.6] overflow-hidden">
                  <img
                    src={coverImage}
                    alt="Cover preview"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                  <div className="absolute top-2.5 left-2.5">
                    <CreationModeBadge mode={creationMode} compact />
                  </div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/70">
                      {genre} · {readingDirection}
                    </p>
                    <p className="font-display text-lg font-semibold text-white truncate">
                      {title.trim() || "Untitled Manga"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Creation Mode */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">
                Choose how AI participates
              </h1>
              <p className="mt-1 text-sm text-fg-secondary">
                This policy is enforced server-side on every endpoint and job
                worker. You can change it later with a full audit trail.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {(["CREATOR", "LIMITED_AI", "AI_ASSISTANCE"] as CreationMode[]).map(
                (m) => {
                  const meta = CREATION_MODE_META[m];
                  const Icon = meta.icon;
                  const active = creationMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleModeSelect(m)}
                      className={cn(
                        "flex flex-col rounded-[12px] border p-5 text-left transition-all cursor-pointer",
                        active
                          ? "border-accent bg-accent-soft/50 ring-1 ring-accent/30"
                          : "border-line bg-surface hover:border-line-strong"
                      )}
                    >
                      <div className="flex items-center justify-between w-full mb-4">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-default bg-elevated text-fg">
                          <Icon className="h-4 w-4" />
                        </span>
                        {active && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-base font-semibold text-fg">
                        {meta.label}
                      </h3>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-fg-muted mt-0.5">
                        {meta.tagline}
                      </p>
                      <p className="mt-3 text-xs text-fg-secondary leading-relaxed flex-1">
                        {meta.description}
                      </p>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* Step 3: AI Capability Configuration */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">
                  Configure AI capabilities
                </h1>
                <p className="mt-1 text-sm text-fg-secondary">
                  Review the 9 capability flags that govern your project.
                </p>
              </div>
              <CreationModeBadge mode={creationMode} />
            </div>

            <AiCapabilityMatrix
              mode={creationMode}
              value={aiCapabilities}
              onChange={setAiCapabilities}
            />
          </div>
        )}

        {/* Step 4: Initial Universe */}
        {step === 4 && (
          <div className="rounded-[12px] border border-line bg-surface p-6 space-y-6">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-default bg-elevated text-accent shrink-0">
                <Globe2 className="h-4 w-4" />
              </span>
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">
                  Seed your universe
                </h1>
                <p className="mt-1 text-sm text-fg-secondary">
                  Optional starting world notes — expand timelines, factions,
                  power systems, and lore inside World Building anytime.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="worldName">Primary world / setting name</Label>
                <Input
                  id="worldName"
                  value={worldName}
                  onChange={(e) => setWorldName(e.target.value)}
                  placeholder="e.g. Neo-Kisaragi Ward 9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="worldSetting">World description & core rules</Label>
                <Textarea
                  id="worldSetting"
                  rows={4}
                  value={worldSetting}
                  onChange={(e) => setWorldSetting(e.target.value)}
                  placeholder="Describe the era, technology or magic laws, atmosphere, and key tensions..."
                />
              </div>
            </div>

            <div className="rounded-lg border border-line bg-elevated/60 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-fg-secondary">
                <ShieldCheck className="h-4 w-4 text-creator" />
                <span>
                  Launching <strong className="text-fg">{title || "Untitled"}</strong>{" "}
                  in <strong className="text-fg">{CREATION_MODE_META[creationMode].label}</strong>
                </span>
              </div>
              <CreationModeBadge mode={creationMode} compact />
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
          <Button
            variant="ghost"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            <ArrowLeft className="h-4 w-4" />
            Previous
          </Button>

          {step < 4 ? (
            <Button
              disabled={!canAdvance}
              onClick={() => setStep((s) => Math.min(4, s + 1))}
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="lg" onClick={handleCreate}>
              <Sparkles className="h-4 w-4" />
              Launch Project Workspace
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}

export default function NewProjectPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-canvas flex items-center justify-center text-xs text-fg-muted">
          Loading project wizard…
        </div>
      }
    >
      <WizardInner />
    </React.Suspense>
  );
}
