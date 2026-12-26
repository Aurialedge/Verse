import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-line-default bg-subtle/70 text-fg-secondary",
        accent: "border-accent/25 bg-accent-soft text-ai-mode",
        creator: "border-creator/25 bg-creator-soft text-creator",
        ai: "border-ai-mode/25 bg-ai-mode-soft text-ai-mode",
        limited: "border-limited/25 bg-limited-soft text-limited",
        danger: "border-danger/25 bg-danger-soft text-danger",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-subtle/70", className)}
      {...props}
    />
  );
}
