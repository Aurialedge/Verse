"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface VerseLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Editorial ink-block mark paired with a small vermilion hanko seal square (朱印).
 * Crisp print proportions designed for warm paper and sumi-ink surfaces.
 */
export function VerseLogo({ compact = false, className }: VerseLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span className="relative flex h-7 w-7 items-center justify-center rounded-[2px] border border-line-strong bg-fg text-fg-inverse">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <path
            d="M4.5 5.5L10.6 18.5H13.4L19.5 5.5H16.6L12 15.6L7.4 5.5H4.5Z"
            fill="currentColor"
          />
        </svg>
        <span
          aria-hidden="true"
          className="absolute -bottom-[2px] -right-[2px] h-[7px] w-[7px] rounded-[1px] bg-[#C63A2A] ring-1 ring-canvas"
        />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-semibold tracking-[0.2em] text-fg leading-none">
          VERSE
        </span>
      )}
    </span>
  );
}
