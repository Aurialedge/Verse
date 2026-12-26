"use client";

import { Lock } from "lucide-react";
import {
  AI_CAPABILITIES,
  type AiCapability,
  type AiCapabilityMap,
  type CreationMode,
} from "@verse/shared-types";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface AiCapabilityMatrixProps {
  mode: CreationMode;
  value: AiCapabilityMap;
  onChange?: (next: AiCapabilityMap) => void;
  readOnly?: boolean;
}

const CATEGORY_LABEL: Record<"story" | "analysis" | "visual", string> = {
  story: "Story & Writing",
  analysis: "Analysis & Continuity",
  visual: "Visual Generation",
};

export function AiCapabilityMatrix({
  mode,
  value,
  onChange,
  readOnly = false,
}: AiCapabilityMatrixProps) {
  const isLocked = readOnly || mode !== "LIMITED_AI";

  const toggle = (key: AiCapability, checked: boolean) => {
    if (isLocked || !onChange) return;
    onChange({ ...value, [key]: checked });
  };

  const groups: Array<"story" | "analysis" | "visual"> = [
    "story",
    "analysis",
    "visual",
  ];

  return (
    <div className="space-y-5">
      {mode !== "LIMITED_AI" && (
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs",
            mode === "CREATOR"
              ? "border-creator/25 bg-creator-soft text-creator"
              : "border-ai-mode/25 bg-ai-mode-soft text-ai-mode"
          )}
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {mode === "CREATOR"
              ? "All 9 AI capabilities are strictly locked OFF under Creator Mode and enforced on the backend."
              : "All 9 AI capabilities are enabled under AI Assistance Mode. Generated outputs always require creator approval."}
          </span>
        </div>
      )}

      {groups.map((group) => (
        <div key={group} className="space-y-1.5">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-fg-muted px-1">
            {CATEGORY_LABEL[group]}
          </p>
          <div className="overflow-hidden rounded-[10px] border border-line bg-surface divide-y divide-line">
            {AI_CAPABILITIES.filter((c) => c.category === group).map((cap) => {
              const checked =
                mode === "CREATOR"
                  ? false
                  : mode === "AI_ASSISTANCE"
                    ? true
                    : value[cap.key];
              return (
                <div
                  key={cap.key}
                  className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-elevated/60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-fg">{cap.label}</p>
                    <p className="text-xs text-fg-secondary mt-0.5">
                      {cap.description}
                    </p>
                  </div>
                  <Switch
                    checked={checked}
                    disabled={isLocked}
                    onCheckedChange={(next) => toggle(cap.key, next)}
                    aria-label={cap.label}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
