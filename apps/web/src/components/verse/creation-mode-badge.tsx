import { PenTool, SlidersHorizontal, Sparkles } from "lucide-react";
import type { CreationMode } from "@verse/shared-types";
import { Badge } from "@/components/ui/badge";

export const CREATION_MODE_META: Record<
  CreationMode,
  {
    label: string;
    shortLabel: string;
    tagline: string;
    description: string;
    variant: "creator" | "ai" | "limited";
    icon: typeof PenTool;
    policyNote: string;
  }
> = {
  CREATOR: {
    label: "Creator Mode",
    shortLabel: "CREATOR",
    tagline: "Zero AI Assistance",
    description:
      "Entirely manual storytelling, illustration uploads, and page composition. AI endpoints are strictly disabled at the backend.",
    variant: "creator",
    icon: PenTool,
    policyNote: "No AI creative operations permitted.",
  },
  AI_ASSISTANCE: {
    label: "AI Assistance Mode",
    shortLabel: "AI ASSIST",
    tagline: "Active Co-Creator",
    description:
      "AI assists with arcs, dialogue, continuity checks, and visual drafts using project context. Every output requires explicit human approval.",
    variant: "ai",
    icon: Sparkles,
    policyNote: "All AI capabilities enabled · approval required.",
  },
  LIMITED_AI: {
    label: "Limited AI Mode",
    shortLabel: "LIMITED AI",
    tagline: "Selective Control",
    description:
      "Choose precisely which of the 9 AI capabilities participate — e.g. backgrounds and continuity checks while keeping writing 100% manual.",
    variant: "limited",
    icon: SlidersHorizontal,
    policyNote: "Custom per-capability backend policy.",
  },
};

export function CreationModeBadge({
  mode,
  compact = false,
  className,
}: {
  mode: CreationMode;
  compact?: boolean;
  className?: string;
}) {
  const meta = CREATION_MODE_META[mode];
  const Icon = meta.icon;
  return (
    <Badge
      variant={meta.variant}
      className={className}
      title={`${meta.label} — ${meta.policyNote}`}
    >
      <Icon className="h-3 w-3" />
      <span className="font-mono text-[10px] tracking-[0.06em]">
        {compact ? meta.shortLabel : meta.label.toUpperCase()}
      </span>
    </Badge>
  );
}
