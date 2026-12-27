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
import { apiBootstrap, verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { CreationModeCard } from "@/components/verse/creation-mode-card";
import { Upload } from "lucide-react";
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
  const _unusedStore = useVerseStore((s) => s.createProject);
  void _unusedStore;
  const [creating, setCreating] = React.useState(false);

  const templateId = params.get("template");
  const modeParam = params.get("mode") as CreationMode | null;
  const tpl = apiBootstrap.getProjectTemplates().find((t) => t.id === templateId);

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

  const [titleError, setTitleError] = React.useState("");

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please upload a PNG, JPG, or WebP cover image.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Cover image must be under 4 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCoverImage(reader.result);
        toast.success("Custom cover loaded (preview state)");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async () => {
    if (title.trim().length < 2) {
      setStep(1);
      toast.error("Please enter a project title first.");
      return;
    }
    setCreating(true);
    try {
      const safeCover = coverImage.startsWith("data:")
        ? COVER_PRESETS[0].url
        : coverImage;
      const created = await verseApi.projects.create({
        title: title.trim(),
        description:
          description.trim() ||
          `An original ${genre.toLowerCase()} manga series crafted inside VERSE.`,
        genre,
        coverImage: safeCover,
        creationMode,
        readingDirection,
        aiCapabilities,
        worldName: worldName.trim(),
        worldSetting: worldSetting.trim(),
      });
      toast.success(`Created "${created.title}" in PostgreSQL`);
      router.push(`/projects/${created.id}`);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        toast.error("Please sign in first to create a project.");
        router.push("/login");
        return;
      }
      toast.error(err instanceof Error ? err.message : "Failed to create project.");
    } finally {
      setCreating(false);
    }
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
                    onClick={() => {
                      if (s.id > 1 && title.trim().length < 2) {
                        setTitleError("Enter at least 2 characters for your project title.");
                        return;
                      }
                      setStep(s.id);
                    }}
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
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (titleError && e.target.value.trim().length >= 2) setTitleError("");
                  }}
                  placeholder="e.g. Echoes of Meridian"
                />
                {titleError && (
                  <p className="text-xs text-danger">{titleError}</p>
                )}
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
                <div className="flex items-center justify-between">
                  <Label>Cover artwork</Label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent hover:underline cursor-pointer">
                    <Upload className="h-3 w-3" />
                    Upload custom
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleCoverUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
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
                    <CreationModeBadge mode={creationMode} compact overlay />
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
                (m) => (
                  <CreationModeCard
                    key={m}
                    mode={m}
                    selected={creationMode === m}
                    onSelect={handleModeSelect}
                  />
                )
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
              onClick={() => {
                if (step === 1 && title.trim().length < 2) {
                  setTitleError("Enter at least 2 characters for your project title.");
                  return;
                }
                setStep((s) => Math.min(4, s + 1));
              }}
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="lg" disabled={creating} onClick={() => void handleCreate()}>
              <Sparkles className="h-4 w-4" />
              {creating ? "Creating in PostgreSQL…" : "Launch Project Workspace"}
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
