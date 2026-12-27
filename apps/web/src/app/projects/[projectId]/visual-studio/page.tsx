"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  Check,
  ImagePlus,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_CAPABILITIES_BY_MODE,
  type AiCapabilityMap,
  type AssetDto,
  type CharacterDto,
  type ComfyUiHealthDto,
  type CreationMode,
  type VisualCapability,
  type VisualGenerationJobDto,
  type VisualVariationDto,
} from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError, resolveApiUrl } from "@/lib/api/http-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import { CreationModeBadge } from "@/components/verse/creation-mode-badge";
import { EmptyState } from "@/components/verse/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const ASPECT_PRESETS = [
  { id: "portrait", label: "Portrait (768×1024)", width: 768, height: 1024 },
  { id: "square", label: "Square (768×768)", width: 768, height: 768 },
  { id: "wide", label: "Wide Panel (1024×640)", width: 1024, height: 640 },
];

const VISUAL_CAPS: Array<{ key: VisualCapability; label: string }> = [
  { key: "PANEL_GENERATION", label: "Manga Panel Artwork" },
  { key: "CHARACTER_IMAGE_GENERATION", label: "Character Reference Sheet" },
  { key: "BACKGROUND_GENERATION", label: "Location Background" },
];

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Request failed.";
}

export default function VisualStudioModulePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [health, setHealth] = React.useState<ComfyUiHealthDto | null>(null);
  const [creationMode, setCreationMode] = React.useState<CreationMode>("LIMITED_AI");
  const [capabilities, setCapabilities] = React.useState<AiCapabilityMap>(
    DEFAULT_CAPABILITIES_BY_MODE.LIMITED_AI
  );
  const [characters, setCharacters] = React.useState<CharacterDto[]>([]);
  const [assets, setAssets] = React.useState<AssetDto[]>([]);
  const [jobs, setJobs] = React.useState<VisualGenerationJobDto[]>([]);

  // Form config
  const [capability, setCapability] = React.useState<VisualCapability>("PANEL_GENERATION");
  const [characterId, setCharacterId] = React.useState("");
  const [selectedRefIds, setSelectedRefIds] = React.useState<string[]>([]);
  const [prompt, setPrompt] = React.useState("");
  const [negativePrompt, setNegativePrompt] = React.useState(
    "watermark, blurry, low contrast, distorted anatomy"
  );
  const [aspectId, setAspectId] = React.useState("portrait");
  const [steps, setSteps] = React.useState(24);
  const [variations, setVariations] = React.useState(2);
  const [seed, setSeed] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Filter & preview modal
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "PENDING_REVIEW" | "APPROVED" | "REJECTED">("ALL");
  const [previewVar, setPreviewVar] = React.useState<VisualVariationDto | null>(null);
  const [actingId, setActingId] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, proj, chars, asList, jobList] = await Promise.all([
        verseApi.visual.health(projectId).catch(() => null),
        verseApi.projects.get(projectId).catch(() => null),
        verseApi.characters.list(projectId).catch(() => []),
        verseApi.assets.list(projectId).catch(() => []),
        verseApi.visual.listJobs(projectId),
      ]);
      if (h) setHealth(h);
      if (proj) {
        setCreationMode(proj.creationMode);
        setCapabilities(proj.aiCapabilities);
      }
      setCharacters(chars);
      setAssets(asList);
      setJobs(jobList);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const isCreatorMode = creationMode === "CREATOR";
  const capAllowed =
    creationMode === "AI_ASSISTANCE" ||
    (creationMode === "LIMITED_AI" && Boolean(capabilities[capability]));

  const handleToggleRef = (assetId: string) => {
    setSelectedRefIds((prev) =>
      prev.includes(assetId)
        ? prev.filter((id) => id !== assetId)
        : prev.length >= 6
          ? prev
          : [...prev, assetId]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const preset = ASPECT_PRESETS.find((a) => a.id === aspectId) ?? ASPECT_PRESETS[0];
    setSubmitting(true);
    try {
      const job = await verseApi.visual.createJob(projectId, {
        capability,
        characterId: characterId || null,
        referenceAssetIds: selectedRefIds,
        prompt: prompt.trim(),
        negativePrompt: negativePrompt.trim(),
        width: preset.width,
        height: preset.height,
        steps,
        variations,
        seed: seed.trim() ? Number(seed) : null,
        idempotencyKey: `vis-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)]);
      if (job.status === "FAILED") {
        toast.error(job.errorMessage || "ComfyUI generation failed.");
      } else {
        toast.success(`Generated ${job.results.length} variation(s) for review`);
      }
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (variationId: string) => {
    setActingId(variationId);
    try {
      await verseApi.visual.approveVariation(projectId, variationId);
      toast.success("Approved & promoted to Assets vault (available in Manga Composer)");
      setPreviewVar(null);
      await loadAll();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (variationId: string) => {
    setActingId(variationId);
    try {
      await verseApi.visual.rejectVariation(projectId, variationId);
      toast.success("Variation rejected");
      setPreviewVar(null);
      await loadAll();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setActingId(null);
    }
  };

  const allVariations = jobs.flatMap((j) =>
    j.results.map((r) => ({ ...r, jobPrompt: j.prompt, jobCap: j.capability }))
  );
  const visibleVariations =
    statusFilter === "ALL"
      ? allVariations
      : allVariations.filter((v) => v.approvalStatus === statusFilter);

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8 space-y-6">
      <Dialog open={Boolean(previewVar)} onOpenChange={(o) => !o && setPreviewVar(null)}>
        <DialogContent className="max-w-2xl rounded-[4px]">
          <DialogHeader>
            <DialogTitle>Variation Preview</DialogTitle>
            <DialogDescription>
              Seed {previewVar?.seed} · Status: {previewVar?.approvalStatus}
            </DialogDescription>
          </DialogHeader>
          {previewVar?.imageUrl && (
            <div className="mt-3 overflow-hidden rounded-[3px] border border-line bg-elevated max-h-[60vh] flex items-center justify-center">
              <img
                src={resolveApiUrl(previewVar.imageUrl)}
                alt={`Variation seed ${previewVar.seed}`}
                className="max-h-[58vh] w-auto object-contain"
              />
            </div>
          )}
          {previewVar?.approvalStatus === "PENDING_REVIEW" && (
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={actingId === previewVar.id}
                onClick={() => void handleReject(previewVar.id)}
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </Button>
              <Button
                size="sm"
                disabled={actingId === previewVar.id}
                onClick={() => void handleApprove(previewVar.id)}
              >
                <Check className="h-3.5 w-3.5" />
                Approve → Assets
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            作画室 · Visual Studio
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.025em]">
            Visual Studio
          </h1>
          <p className="mt-1 text-xs text-fg-secondary max-w-2xl">
            Condition ComfyUI artwork on character references and assets. Dialogue text is intentionally excluded from generated art and rendered cleanly as editable vector bubbles in the Manga Composer.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <CreationModeBadge mode={creationMode} />
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1 font-mono text-[10px]",
              health?.reachable
                ? "border-creator/40 bg-creator/10 text-creator"
                : "border-limited/40 bg-limited/10 text-limited"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                health?.reachable ? "bg-creator" : "bg-limited"
              )}
            />
            {health?.reachable
              ? "ComfyUI Ready"
              : health?.configured
                ? "ComfyUI Offline"
                : "ComfyUI Unconfigured"}
          </span>
          <Button variant="ghost" size="icon-sm" onClick={() => void loadAll()} aria-label="Refresh">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </header>

      {error && <ApiErrorBanner message={error} onRetry={loadAll} />}

      {isCreatorMode && (
        <div className="flex items-start gap-3 rounded-[4px] border border-line bg-elevated/60 p-4 text-xs">
          <Lock className="h-4 w-4 text-creator shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-fg">AI Visual Generation Disabled (Creator Mode)</p>
            <p className="text-fg-secondary mt-0.5">
              This project strictly blocks all visual AI endpoints on the server. Upload hand-drawn artwork directly in the Assets vault and compose pages manually in Manga Composer.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] items-start">
        {/* Left Prompt & Reference Configuration */}
        <form
          onSubmit={handleGenerate}
          className="rounded-[4px] border border-line bg-surface p-5 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold border-b border-line pb-3">
            Render Parameters
          </h2>

          <div className="space-y-1.5">
            <Label htmlFor="vs-cap">Capability</Label>
            <select
              id="vs-cap"
              value={capability}
              onChange={(e) => setCapability(e.target.value as VisualCapability)}
              className="h-9 w-full rounded-[3px] border border-line-default bg-elevated px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
            >
              {VISUAL_CAPS.map((c) => {
                const enabled =
                  creationMode === "AI_ASSISTANCE" ||
                  (creationMode === "LIMITED_AI" && Boolean(capabilities[c.key]));
                return (
                  <option key={c.key} value={c.key}>
                    {c.label} {enabled ? "" : "(disabled by policy)"}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vs-char">Character Reference (optional)</Label>
            <select
              id="vs-char"
              value={characterId}
              onChange={(e) => setCharacterId(e.target.value)}
              className="h-9 w-full rounded-[3px] border border-line-default bg-elevated px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
            >
              <option value="">None — free composition</option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.roleType})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vs-prompt">Artwork Prompt</Label>
            <Textarea
              id="vs-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="High-contrast seinen ink linework, screentone shadows, rainy rooftop silhouette, dramatic low angle…"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vs-neg">Negative Prompt</Label>
            <Input
              id="vs-neg"
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              className="text-xs rounded-[3px]"
            />
            <p className="font-mono text-[9px] text-fg-muted">
              Speech bubbles & rendered captions are automatically suppressed.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="vs-aspect">Aspect</Label>
              <select
                id="vs-aspect"
                value={aspectId}
                onChange={(e) => setAspectId(e.target.value)}
                className="h-9 w-full rounded-[3px] border border-line-default bg-elevated px-2 text-xs text-fg"
              >
                {ASPECT_PRESETS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="vs-vars">Variations</Label>
              <select
                id="vs-vars"
                value={variations}
                onChange={(e) => setVariations(Number(e.target.value))}
                className="h-9 w-full rounded-[3px] border border-line-default bg-elevated px-2 text-xs text-fg"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} variation{n > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="vs-steps">Steps</Label>
              <Input
                id="vs-steps"
                type="number"
                min={4}
                max={60}
                value={steps}
                onChange={(e) => setSteps(Number(e.target.value))}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="vs-seed">Seed (optional)</Label>
              <Input
                id="vs-seed"
                type="number"
                placeholder="Random"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Reference Assets Strip */}
          {assets.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-line">
              <Label>Attach Reference Assets ({selectedRefIds.length}/6)</Label>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-1">
                {assets.slice(0, 12).map((a) => {
                  const selected = selectedRefIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handleToggleRef(a.id)}
                      className={cn(
                        "rounded-[2px] border px-2 py-0.5 font-mono text-[10px] cursor-pointer truncate max-w-[140px]",
                        selected
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-line bg-elevated text-fg-secondary hover:text-fg"
                      )}
                    >
                      {a.filename}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting || isCreatorMode || !capAllowed}
            className="w-full"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {submitting ? "Rendering via ComfyUI…" : "Generate Variations"}
          </Button>
        </form>

        {/* Right Variations Gallery & Generation History */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "PENDING_REVIEW", "APPROVED", "REJECTED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "rounded-[3px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] cursor-pointer",
                    statusFilter === st
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-line bg-surface text-fg-secondary hover:text-fg"
                  )}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>
            <span className="font-mono text-[10px] text-fg-muted">
              {jobs.length} job(s) · {allVariations.length} variation(s)
            </span>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-64 animate-pulse rounded-[4px] border border-line bg-surface/60" />
              ))}
            </div>
          ) : visibleVariations.length === 0 ? (
            <EmptyState
              icon={ImagePlus}
              title="No generated variations yet"
              description="Configure a prompt and character reference on the left to dispatch a ComfyUI render job. Approved outputs promote straight into your Assets vault for the Manga Composer."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleVariations.map((v) => (
                <article
                  key={v.id}
                  className="overflow-hidden rounded-[4px] border border-line bg-surface flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewVar(v)}
                    className="relative h-56 bg-elevated border-b border-line overflow-hidden cursor-pointer"
                  >
                    {v.imageUrl ? (
                      <img
                        src={resolveApiUrl(v.imageUrl)}
                        alt={`Seed ${v.seed}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-fg-muted">
                        No preview
                      </div>
                    )}
                    <span
                      className={cn(
                        "absolute left-2 top-2 rounded-[2px] border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em] backdrop-blur-sm",
                        v.approvalStatus === "APPROVED"
                          ? "border-creator/40 bg-canvas/85 text-creator"
                          : v.approvalStatus === "REJECTED"
                            ? "border-danger/40 bg-canvas/85 text-danger"
                            : "border-limited/40 bg-canvas/85 text-limited"
                      )}
                    >
                      {v.approvalStatus.replace("_", " ")}
                    </span>
                  </button>
                  <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="font-mono text-[10px] text-fg-muted">
                        Seed {v.seed} · #{v.variationIndex + 1}
                      </p>
                      <p className="mt-1 text-xs text-fg-secondary line-clamp-2">
                        {v.jobPrompt}
                      </p>
                    </div>
                    {v.approvalStatus === "PENDING_REVIEW" && (
                      <div className="flex gap-1.5 pt-2 border-t border-line">
                        <Button
                          size="xs"
                          disabled={actingId === v.id}
                          onClick={() => void handleApprove(v.id)}
                          className="flex-1"
                        >
                          <Check className="h-3 w-3" />
                          Approve
                        </Button>
                        <Button
                          variant="secondary"
                          size="xs"
                          disabled={actingId === v.id}
                          onClick={() => void handleReject(v.id)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Job Log */}
          {jobs.length > 0 && (
            <div className="rounded-[4px] border border-line bg-surface p-4 space-y-2.5">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
                Generation Job History
              </h3>
              <ul className="divide-y divide-line">
                {jobs.slice(0, 8).map((j) => (
                  <li key={j.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-fg truncate">{j.prompt}</p>
                      <p className="font-mono text-[10px] text-fg-muted">
                        {j.capability} · {j.width}×{j.height} · {j.steps} steps
                        {j.errorMessage ? ` · ${j.errorMessage}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-mono text-[9px] uppercase px-2 py-0.5 rounded-[2px] border shrink-0",
                        j.status === "COMPLETED"
                          ? "border-creator/40 text-creator"
                          : "border-danger/40 text-danger"
                      )}
                    >
                      {j.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
