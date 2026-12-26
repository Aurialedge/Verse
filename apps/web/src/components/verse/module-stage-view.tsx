"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { useVerseStore } from "@/stores/verse-store";
import { CreationModeBadge } from "@/components/verse/creation-mode-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function ModuleStageView({
  title,
  phaseLabel,
  description,
  plannedFeatures,
  creatorModeRestricted = false,
}: {
  title: string;
  phaseLabel: string;
  description: string;
  plannedFeatures: string[];
  creatorModeRestricted?: boolean;
}) {
  const { projectId } = useParams<{ projectId: string }>();
  const project = useVerseStore((s) =>
    s.projects.find((p) => p.id === projectId)
  );

  const isLocked =
    creatorModeRestricted && project?.creationMode === "CREATOR";

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="accent">{phaseLabel}</Badge>
            {project && <CreationModeBadge mode={project.creationMode} compact />}
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.025em]">
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-fg-secondary leading-relaxed">
            {description}
          </p>
        </div>
      </div>

      {isLocked && (
        <div className="flex items-start gap-3 rounded-[10px] border border-creator/25 bg-creator-soft p-4 text-xs text-creator">
          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              AI visual generation is disabled under Creator Mode
            </p>
            <p className="mt-0.5 opacity-90">
              In Phase 5, this studio operates strictly as a manual reference
              and uploaded-artwork comparison workspace for Creator Mode
              projects.
            </p>
          </div>
        </div>
      )}

      <div className="rounded-[12px] border border-line bg-surface p-6 space-y-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
          Scheduled Capabilities
        </p>
        <ul className="grid gap-2.5 sm:grid-cols-2 text-sm text-fg-secondary">
          {plannedFeatures.map((feat) => (
            <li
              key={feat}
              className="flex items-center gap-2.5 rounded-md border border-line bg-elevated/40 px-3 py-2 text-xs"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>

        <div className="pt-4 border-t border-line flex items-center justify-between">
          <span className="text-xs text-fg-muted">
            No fake placeholder actions — full backend-wired implementation lands in{" "}
            {phaseLabel}.
          </span>
          <Button variant="secondary" size="sm" asChild>
            <Link href={`/projects/${projectId}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Overview
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
