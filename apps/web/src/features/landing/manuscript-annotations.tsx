"use client";

import * as React from "react";

/**
 * Act 5 collaborator margin layer: vermilion red-pen editor proof marks,
 * handwritten-style structural notes, and subtle live collaborator pointers
 * resting directly on the physical manuscript surface.
 */
export function ManuscriptAnnotations({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Red-pen proof circle & arrow — top right */}
      <svg
        className="absolute top-[11%] right-[7%] w-[24%] min-w-[110px] text-[#C63A2A]"
        viewBox="0 0 180 90"
        fill="none"
      >
        <path
          d="M18 48C14 22 68 8 118 16C160 22 168 54 134 68C96 82 28 74 18 48Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeDasharray="4 2"
          opacity="0.88"
        />
        <path
          d="M24 62L6 82M6 82L16 80M6 82L9 72"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>

      {/* Editor Margin Note Tag */}
      <div className="annotation-item absolute top-[6%] left-[5%] bg-[#FBF8F1]/95 border border-[#C63A2A]/50 px-2.5 py-1.5 shadow-sm max-w-[180px]">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#C63A2A]" />
          <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#C63A2A]">
            Devon · Editor
          </span>
        </div>
        <p className="text-[10px] leading-snug text-[#161412]">
          Hold the silent beat one frame longer before the rain hits.
        </p>
      </div>

      {/* Illustrator Cursor + Chip */}
      <div className="annotation-item absolute bottom-[24%] left-[12%] flex items-start gap-1">
        <svg className="h-3.5 w-3.5 text-[#265947] drop-shadow-sm" viewBox="0 0 16 16" fill="currentColor">
          <path d="M2 1.5L13.5 7.2L8.2 8.8L6.5 14L2 1.5Z" />
        </svg>
        <span className="mt-2 bg-[#265947] text-[#FBF8F1] font-mono text-[8px] uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-[1px] shadow-sm">
          Hana · Inking
        </span>
      </div>

      {/* Writer Cursor + Chip */}
      <div className="annotation-item absolute top-[52%] right-[10%] flex items-start gap-1">
        <svg className="h-3.5 w-3.5 text-[#3D5675] drop-shadow-sm" viewBox="0 0 16 16" fill="currentColor">
          <path d="M2 1.5L13.5 7.2L8.2 8.8L6.5 14L2 1.5Z" />
        </svg>
        <span className="mt-2 bg-[#3D5675] text-[#FBF8F1] font-mono text-[8px] uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-[1px] shadow-sm">
          Mei · Dialogue v4
        </span>
      </div>

      {/* Bottom red-pen approval mark */}
      <div className="annotation-item absolute bottom-[8%] right-[7%] flex items-center gap-2 border border-[#C63A2A]/60 bg-[#FBF8F1]/92 px-2.5 py-1">
        <span className="font-jp text-[11px] font-bold text-[#C63A2A]">校了</span>
        <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#161412]">
          Ch. 07 · Approved
        </span>
      </div>
    </div>
  );
}
