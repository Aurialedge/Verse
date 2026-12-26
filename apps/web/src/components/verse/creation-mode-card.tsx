import { Check } from "lucide-react";
import type { CreationMode } from "@verse/shared-types";
import { CREATION_MODE_META } from "@/components/verse/creation-mode-badge";
import { cn } from "@/lib/utils";

interface CreationModeCardProps {
  mode: CreationMode;
  selected: boolean;
  onSelect: (mode: CreationMode) => void;
  compact?: boolean;
}

export function CreationModeCard({
  mode,
  selected,
  onSelect,
  compact = false,
}: CreationModeCardProps) {
  const meta = CREATION_MODE_META[mode];
  const Icon = meta.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(mode)}
      aria-pressed={selected}
      className={cn(
        "flex flex-col rounded-[12px] border text-left transition-all cursor-pointer",
        compact ? "p-4" : "p-5",
        selected
          ? "border-accent bg-accent-soft/50 ring-1 ring-accent/30"
          : "border-line bg-surface hover:border-line-strong"
      )}
    >
      <div className="flex items-center justify-between w-full mb-3">
        <span
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
            selected
              ? "border-accent/40 bg-accent-soft text-accent"
              : "border-line-default bg-elevated text-fg"
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        {selected && (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
            <Check className="h-3 w-3" />
          </span>
        )}
      </div>
      <h3 className="font-display text-sm sm:text-base font-semibold text-fg">
        {meta.label}
      </h3>
      <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-fg-muted mt-0.5">
        {meta.tagline}
      </p>
      {!compact && (
        <p className="mt-3 text-xs text-fg-secondary leading-relaxed flex-1">
          {meta.description}
        </p>
      )}
    </button>
  );
}
