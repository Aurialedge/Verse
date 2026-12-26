"use client";

import * as React from "react";

/**
 * Act 6 live crisp vector speech bubbles & editable manga lettering
 * positioned directly inside the open white ink gutters/sky areas of
 * `act6-final-manga-page.jpg` — zero ink occluded, 100% live editable text.
 */
export function ManuscriptFinalDialogue({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${className}`}
    >
      {/* Top Panel — Narration caption box in upper-left rain sky */}
      <div className="dialogue-bubble absolute top-[12%] left-[15.5%] border border-[#161412] bg-[#FBF8F1] px-1.5 sm:px-2 py-0.5 sm:py-1 shadow-[1.5px_1.5px_0_#161412]">
        <p className="font-mono text-[6px] sm:text-[7.5px] uppercase tracking-[0.08em] text-[#161412] leading-none whitespace-nowrap">
          Ward 09 · 02:14
        </p>
      </div>

      {/* Top Panel — Speech bubble in open sky upper-right */}
      <div className="dialogue-bubble absolute top-[16.5%] sm:top-[13%] right-[16%] max-w-[38%] sm:max-w-[35%] rounded-[999px] border-[1.25px] border-[#161412] bg-[#FBF8F1] px-2 sm:px-2.5 py-1 sm:py-1.5 text-center shadow-[0_2px_6px_rgba(22,20,18,0.08)]">
        <p className="font-jp text-[6px] sm:text-[7.5px] font-medium leading-[1.22] text-[#161412]">
          They erased the skyline from every ledger…
        </p>
      </div>

      {/* Middle-Right Panel — Crisp bubble nestled in empty white area above protagonist's eyes */}
      <div className="dialogue-bubble absolute top-[39%] right-[21%] rounded-[999px] border-[1.25px] border-[#161412] bg-[#FBF8F1] px-3 py-1.5 text-center shadow-[0_2px_6px_rgba(22,20,18,0.08)]">
        <p className="font-jp text-[7.5px] sm:text-[8.5px] font-semibold leading-none text-[#161412] whitespace-nowrap">
          …except mine.
        </p>
      </div>

      {/* Bottom Margin — Editorial closing caption aligned to bottom trim */}
      <div className="dialogue-bubble absolute bottom-[4.5%] inset-x-0 flex justify-center">
        <span className="border-b border-[#C63A2A] pb-0.5 font-display text-[9px] sm:text-[10.5px] italic text-[#161412] bg-[#F7F3EA]/90 px-2">
          Every universe begins with a single line.
        </span>
      </div>
    </div>
  );
}
