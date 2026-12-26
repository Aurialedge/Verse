import { Check, CloudOff, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type SaveStatus = "saved" | "saving" | "offline" | "error";

export function AutosaveIndicator({
  status,
  className,
}: {
  status: SaveStatus;
  className?: string;
}) {
  const config = {
    saved: { icon: Check, label: "Saved", color: "text-creator" },
    saving: { icon: Loader2, label: "Saving…", color: "text-fg-secondary" },
    offline: { icon: CloudOff, label: "Offline · queued", color: "text-limited" },
    error: { icon: AlertCircle, label: "Sync error", color: "text-danger" },
  }[status];

  const Icon = config.icon;

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[11px]",
        config.color,
        className
      )}
    >
      <Icon className={cn("h-3 w-3", status === "saving" && "animate-spin")} />
      <span>{config.label}</span>
    </span>
  );
}
