"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AiCapability,
  AiCapabilityMap,
  AiEngineHealthDto,
  AiGenerationJobDto,
  CreationMode,
} from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const TEXT_CAPABILITIES: Array<{ key: AiCapability; label: string }> = [
  { key: "STORY_GENERATION", label: "Story Beats & Prose" },
  { key: "DIALOGUE_ASSISTANCE", label: "Dialogue Assistance" },
  { key: "PLOT_ANALYSIS", label: "Plot Analysis" },
  { key: "GRAMMAR_ASSISTANCE", label: "Grammar & Clarity" },
  { key: "CONTINUITY_CHECKS", label: "Continuity Check" },
  { key: "CHARACTER_GENERATION", label: "Character Proposal" },
];

interface AiAssistancePanelProps {
  projectId: string;
  sceneId: string | null;
  sceneTitle: string;
  sceneProse: string;
  creationMode: CreationMode;
  capabilities: AiCapabilityMap;
  onApproved: () => void;
}

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "AI request failed.";
}

export function AiAssistancePanel({
  projectId,
  sceneId,
  sceneTitle,
  sceneProse,
  creationMode,
  capabilities,
  onApproved,
}: AiAssistancePanelProps) {
  const [health, setHealth] = React.useState<AiEngineHealthDto | null>(null);
  const [jobs, setJobs] = React.useState<AiGenerationJobDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [capability, setCapability] = React.useState<AiCapability>("STORY_GENERATION");
  const [prompt, setPrompt] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [actingId, setActingId] = React.useState<string | null>(null);

  const loadState = React.useCallback(async () => {
    setLoading(true);
    try {
      const [h, j] = await Promise.all([
        verseApi.ai.health(projectId).catch(() => null),
        verseApi.ai.listJobs(projectId).catch(() => []),
      ]);
      if (h) setHealth(h);
      setJobs(j);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadState();
  }, [loadState]);

  // Poll quietly only when active jobs are PENDING/QUEUED/PROCESSING
  React.useEffect(() => {
    const hasActive = jobs.some((j) =>
      ["PENDING", "QUEUED", "PROCESSING"].includes(j.status)
    );
    if (!hasActive) return;
    const timer = setInterval(() => {
      void verseApi.ai.listJobs(projectId).then(setJobs).catch(() => undefined);
    }, 3000);
    return () => clearInterval(timer);
  }, [jobs, projectId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setSubmitting(true);
    try {
      const idempotencyKey = `ui-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const created = await verseApi.ai.createJob(projectId, {
        capability,
        prompt: prompt.trim(),
        targetType: "SCENE",
        targetId: sceneId,
        context: {
          sceneTitle,
          excerpt: sceneProse.replace(/<[^>]+>/g, " ").trim().slice(0, 600),
        },
        idempotencyKey,
      });
      setJobs((prev) =>
        prev.some((j) => j.id === created.id) ? prev : [created, ...prev]
      );
      setPrompt("");
      toast.success(
        created.deduplicated
          ? "Duplicate request matched existing job"
          : "AI job queued for review-gated generation"
      );
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (resultId: string, applyMode: "APPEND" | "REPLACE") => {
    setActingId(resultId);
    try {
      await verseApi.ai.approveResult(projectId, resultId, { applyMode });
      toast.success(
        `Approved & ${applyMode === "APPEND" ? "appended to" : "replaced in"} scene with AI_APPROVED snapshot`
      );
      await loadState();
      onApproved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (resultId: string) => {
    setActingId(resultId);
    try {
      await verseApi.ai.rejectResult(projectId, resultId, "Rejected from Story Studio");
      toast.success("Output rejected — canonical manuscript untouched");
      await loadState();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setActingId(null);
    }
  };

  if (creationMode === "CREATOR") {
    return (
      <div className="p-4 space-y-3">
        <div className="rounded-[4px] border border-line bg-elevated/60 p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-fg">
            <Lock className="h-4 w-4 text-creator" />
            <span>AI Disabled in Creator Mode</span>
          </div>
          <p className="text-fg-secondary leading-relaxed">
            Every AI capability is enforced as blocked by the backend policy engine. Your manuscript remains 100% manual.
          </p>
        </div>
      </div>
    );
  }

  const capAllowed =
    creationMode === "AI_ASSISTANCE" || Boolean(capabilities[capability]);

  return (
    <div className="p-4 space-y-4 overflow-y-auto flex-1">
      {/* Health Strip */}
      <div className="flex items-center justify-between gap-2 rounded-[3px] border border-line bg-elevated/50 px-3 py-2 text-[10px] font-mono">
        <span className="flex items-center gap-1.5">
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              health?.ollamaReachable
                ? "bg-creator"
                : health?.engineReachable
                  ? "bg-limited"
                  : "bg-danger"
            )}
          />
          {health?.ollamaReachable
            ? `Ollama ready · ${health.defaultModel ?? "model"}`
            : health?.engineReachable
              ? "AI engine up · Ollama offline"
              : "AI engine offline (manual mode works)"}
        </span>
        <button
          type="button"
          aria-label="Refresh AI status"
          onClick={() => void loadState()}
          className="text-fg-muted hover:text-fg cursor-pointer"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      </div>

      {/* Request Form */}
      <form onSubmit={handleSubmit} className="space-y-3 border-b border-line pb-4">
        <div className="space-y-1">
          <Label htmlFor="ai-cap">Capability</Label>
          <select
            id="ai-cap"
            value={capability}
            onChange={(e) => setCapability(e.target.value as AiCapability)}
            className="h-8 w-full rounded-[3px] border border-line-default bg-surface px-2 text-xs text-fg focus:outline-none focus:border-accent"
          >
            {TEXT_CAPABILITIES.map((c) => {
              const enabled =
                creationMode === "AI_ASSISTANCE" || Boolean(capabilities[c.key]);
              return (
                <option key={c.key} value={c.key}>
                  {c.label} {enabled ? "" : "(disabled by policy)"}
                </option>
              );
            })}
          </select>
        </div>

        {!capAllowed && (
          <div className="flex items-center gap-1.5 text-[11px] text-danger">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Disabled under Limited AI policy (server-enforced).</span>
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor="ai-prompt">Prompt for Review Draft</Label>
          <Textarea
            id="ai-prompt"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Suggest a tense beat before the door opens…"
            className="text-xs rounded-[3px] min-h-[72px]"
            required
          />
        </div>

        <Button type="submit" size="xs" disabled={submitting || !capAllowed} className="w-full">
          {submitting ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Send className="h-3 w-3" />
          )}
          Queue AI Draft (Requires Approval)
        </Button>
      </form>

      {/* Generation History & Approval Queue */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-fg-muted">
            Generation Queue ({jobs.length})
          </span>
          <Sparkles className="h-3 w-3 text-accent" />
        </div>

        {loading ? (
          <div className="h-20 animate-pulse rounded-[3px] bg-subtle" />
        ) : jobs.length === 0 ? (
          <p className="text-xs text-fg-muted italic">
            No AI jobs queued yet. Generated outputs always wait for explicit human approval.
          </p>
        ) : (
          <ul className="space-y-3">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="rounded-[3px] border border-line bg-surface p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-fg-muted truncate">
                    {job.capability.replace(/_/g, " ")}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[9px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[2px] border",
                      job.status === "COMPLETED"
                        ? "border-creator/40 text-creator bg-creator/10"
                        : job.status === "FAILED" || job.status === "CANCELLED"
                          ? "border-danger/40 text-danger bg-danger-soft"
                          : "border-limited/40 text-limited bg-limited/10"
                    )}
                  >
                    {job.status}
                  </span>
                </div>

                {job.errorMessage && (
                  <p className="text-[11px] text-danger leading-snug">
                    {job.errorMessage}
                  </p>
                )}

                {job.result && (
                  <div className="space-y-2 border-t border-line pt-2">
                    <p className="text-xs text-fg leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {job.result.outputText}
                    </p>
                    <p className="font-mono text-[9px] text-fg-muted">
                      {job.result.modelName} · {job.result.approvalStatus}
                    </p>

                    {job.result.approvalStatus === "PENDING_REVIEW" && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <Button
                          size="xs"
                          disabled={actingId === job.result.id}
                          onClick={() => void handleApprove(job.result!.id, "APPEND")}
                        >
                          <Check className="h-3 w-3" />
                          Append
                        </Button>
                        <Button
                          variant="secondary"
                          size="xs"
                          disabled={actingId === job.result.id}
                          onClick={() => void handleApprove(job.result!.id, "REPLACE")}
                        >
                          Replace
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          disabled={actingId === job.result.id}
                          onClick={() => void handleReject(job.result!.id)}
                          className="text-danger hover:text-danger"
                        >
                          <X className="h-3 w-3" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
