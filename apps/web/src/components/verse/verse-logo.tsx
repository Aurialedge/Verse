"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface VerseLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Geometric ink-panel monogram for VERSE.
 * Crisp dual diagonal frame symbolizing manga panels and interconnected worlds.
 */
export function VerseLogo({ compact = false, className }: VerseLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span className="relative flex h-7 w-7 items-center justify-center rounded-md bg-fg text-fg-inverse shadow-sm">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 5.5L10.6 18.5H13.4L19.5 5.5H16.4L12 15.2L7.6 5.5H4.5Z"
            fill="currentColor"
          />
          <rect
            x="16.5"
            y="15.2"
            width="3.2"
            height="3.2"
            rx="0.6"
            fill="#7C5CFF"
          />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-[15px] font-semibold tracking-[0.14em] text-fg">
          VERSE
        </span>
      )}
    </span>
  );
}
