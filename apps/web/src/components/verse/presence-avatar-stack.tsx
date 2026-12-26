import { cn } from "@/lib/utils";

interface PresenceMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  color: string;
  online: boolean;
}

export function PresenceAvatarStack({
  members,
  max = 4,
  className,
}: {
  members: PresenceMember[];
  max?: number;
  className?: string;
}) {
  const visible = members.slice(0, max);
  const overflow = members.length - visible.length;

  return (
    <div className={cn("flex items-center -space-x-2", className)}>
      {visible.map((m) => (
        <div
          key={m.id}
          title={`${m.name} (${m.role})${m.online ? " · Online" : ""}`}
          className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface text-[10px] font-semibold text-white ring-1 ring-black/20"
          style={{ backgroundColor: m.color }}
        >
          {m.initials}
          {m.online && (
            <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-surface bg-creator" />
          )}
        </div>
      ))}
      {overflow > 0 && (
        <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-subtle text-[10px] font-medium text-fg-secondary">
          +{overflow}
        </div>
      )}
    </div>
  );
}
