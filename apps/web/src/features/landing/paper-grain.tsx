"use client";

import * as React from "react";

/**
 * Lightweight SVG grain + authentic Japanese manga B4 registration marks (トンボ / tonbo).
 * Adds unmistakable physical print craft with zero image requests.
 */
export function CropMarks({
  className = "",
  color = "currentColor",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={{ color }}
    >
      {/* Top-left tonbo */}
      <svg className="absolute top-2.5 left-2.5 h-4 w-4 opacity-50" viewBox="0 0 16 16" fill="none">
        <path d="M0 10H10V0M0 6H6V0" stroke="currentColor" strokeWidth="0.75" />
      </svg>
      {/* Top-right tonbo */}
      <svg className="absolute top-2.5 right-2.5 h-4 w-4 opacity-50" viewBox="0 0 16 16" fill="none">
        <path d="M16 10H6V0M16 6H10V0" stroke="currentColor" strokeWidth="0.75" />
      </svg>
      {/* Bottom-left tonbo */}
      <svg className="absolute bottom-2.5 left-2.5 h-4 w-4 opacity-50" viewBox="0 0 16 16" fill="none">
        <path d="M0 6H10V16M0 10H6V16" stroke="currentColor" strokeWidth="0.75" />
      </svg>
      {/* Bottom-right tonbo */}
      <svg className="absolute bottom-2.5 right-2.5 h-4 w-4 opacity-50" viewBox="0 0 16 16" fill="none">
        <path d="M16 6H6V16M16 10H10V16" stroke="currentColor" strokeWidth="0.75" />
      </svg>
    </div>
  );
}

/**
 * Tiny vermilion Hanko seal stamp (朱印) used as a restrained signature accent.
 */
export function HankoSeal({
  glyph = "創",
  size = "md",
  className = "",
}: {
  glyph?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "h-6 w-6 text-[11px]"
      : size === "lg"
        ? "h-10 w-10 text-base"
        : "h-7 w-7 text-[13px]";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center border border-[#C63A2A] bg-[#C63A2A]/90 font-jp font-semibold text-[#FBF8F1] rounded-[2px] leading-none select-none shadow-[0_0_0_1px_rgba(198,58,42,0.25)_inset] ${dims} ${className}`}
    >
      {glyph}
    </span>
  );
}
