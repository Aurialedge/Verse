"use client";

import * as React from "react";
import { CropMarks, HankoSeal } from "@/features/landing/paper-grain";
import { ManuscriptAnnotations } from "@/features/landing/manuscript-annotations";
import { ManuscriptFinalDialogue } from "@/features/landing/manuscript-final-dialogue";

/**
 * The central physical 2.5D hinged B4 manga manuscript folio.
 *
 * Geometry:
 *   - Center Spine Sheet (anchor): cover jacket -> storyboard pencils -> collab -> finished manga page
 *   - Top Flap (hinged bottom): unfolds UP in Act 2 revealing sumi-ink World Map
 *   - Left Wing (hinged right): unfolds LEFT in Act 3 revealing Character Turnaround Settei
 *   - Right Wing (hinged left): unfolds RIGHT in Act 4 revealing Story Arc / Script Beats
 *
 * All hinge rotations, layer opacities, and shadow depths are scrubbed directly
 * by GSAP ScrollTrigger inside `manuscript-experience.tsx` via CSS classes/refs.
 */
export const ManuscriptFolio = React.forwardRef<HTMLDivElement>(
  function ManuscriptFolio(_, ref) {
    return (
      <div
        className="relative flex items-center justify-center w-full select-none"
        style={{ perspective: "1800px" }}
      >
        {/* Separate cursor-parallax wrapper so mouse tilt never fights ScrollTrigger */}
        <div ref={ref} className="preserve-3d will-change-transform">
        {/* Scroll-driven unfolding rig */}
        <div
          className="folio-rig relative preserve-3d will-change-transform"
          style={{
            width: "clamp(210px, min(26vw, 44vh), 360px)",
            aspectRatio: "0.71 / 1", /* authentic Japanese B4 manga sheet ratio (257:364) */
          }}
        >
          {/* Ambient Drafting Desk Contact Shadow */}
          <div
            aria-hidden="true"
            className="folio-shadow absolute -inset-x-[12%] -bottom-[10%] top-[14%] rounded-[8px] bg-black/70 blur-[34px] -z-20 pointer-events-none"
          />

          {/* ─── TOP FLAP (Act 2: World Map Cartography) ─── */}
          <div
            className="leaf-top absolute left-0 right-0 bottom-full h-[54%] origin-bottom preserve-3d will-change-transform z-30"
            style={{ transform: "rotateX(-168deg) translateZ(2px)" }}
          >
            {/* Front/Inner Face (revealed when unfolded UP) */}
            <div className="backface-hidden absolute inset-0 paper-surface border border-[#161412]/18 shadow-[0_-12px_28px_-14px_rgba(0,0,0,0.45)] overflow-hidden">
              <img
                src="/images/act2-world-map.jpg"
                alt="Hand-inked manga world cartography and citadel ruin sketch"
                className="h-full w-full object-cover opacity-[0.94] mix-blend-multiply"
              />
              <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.12em] text-[#4E4942]">
                <span>世界 · World Bible</span>
                <span>Map 01 / Citadel Elevation</span>
              </div>
              <div
                aria-hidden="true"
                className="top-crease pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#161412]/22 to-transparent"
              />
            </div>
            {/* Outer Closed Back (visible when folded down over the blank cover) */}
            <div
              className="backface-hidden absolute inset-0 paper-surface border border-[#161412]/18 shadow-[0_6px_18px_-8px_rgba(22,20,18,0.28)]"
              style={{ transform: "rotateX(180deg)" }}
            >
              <div className="h-full w-full flex flex-col justify-between p-5">
                <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.16em] text-[#766F66]">
                  <span>B4 · 257×364mm</span>
                  <span>原稿用紙</span>
                </div>
                <div className="text-center space-y-2">
                  <div className="font-display text-3xl sm:text-[34px] font-medium tracking-[0.22em] pl-[0.22em] text-[#161412]">
                    VERSE
                  </div>
                  <div className="mx-auto h-px w-8 bg-[#C63A2A]" />
                </div>
                <div className="border-t border-[#161412]/15 pt-2 flex items-center justify-between">
                  <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#766F66]">
                    Folio 001
                  </span>
                  <HankoSeal glyph="創" size="sm" />
                </div>
              </div>
              <div className="absolute inset-0 bg-gradient-to-b from-[#161412]/8 to-transparent pointer-events-none" />
            </div>
          </div>

          {/* ─── LEFT WING (Act 3: Character Model Sheet / Settei) ─── */}
          <div
            className="leaf-left absolute top-0 bottom-0 right-full w-[94%] origin-right preserve-3d will-change-transform z-10 hidden md:block"
            style={{ transform: "rotateY(172deg) translateZ(-2px)", opacity: 0 }}
          >
            {/* Inner Face (revealed when unfolded LEFT) */}
            <div className="backface-hidden absolute inset-0 paper-surface border border-[#161412]/18 shadow-[-18px_10px_34px_-18px_rgba(0,0,0,0.5)] overflow-hidden">
              <img
                src="/images/act3-character-sheet.jpg"
                alt="Japanese manga character turnaround and expression model sheet"
                className="h-full w-full object-cover object-center opacity-[0.96] mix-blend-multiply"
              />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.12em] text-[#4E4942]">
                <span>人物 · Settei 01</span>
                <span>Kael · 3 Expressions</span>
              </div>
              <div className="absolute top-3 left-3 border-l-2 border-[#C63A2A] pl-2 bg-[#F2ECE1]/85 py-0.5 pr-2">
                <p className="font-display text-xs font-semibold text-[#161412]">
                  Kael Ren
                </p>
                <p className="font-mono text-[7px] uppercase tracking-[0.08em] text-[#5A554E]">
                  Protagonist · Courier
                </p>
              </div>
              <div
                aria-hidden="true"
                className="left-crease pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#161412]/22 to-transparent"
              />
            </div>
            {/* Outer Closed Back */}
            <div
              className="backface-hidden absolute inset-0 paper-surface border border-[#161412]/15"
              style={{ transform: "rotateY(180deg)" }}
            >
              <div className="h-full w-full border-[1px] border-dashed border-[#161412]/12 m-3 w-[calc(100%-24px)] h-[calc(100%-24px)] flex items-end justify-end p-3">
                <span className="font-mono text-[8px] tracking-[0.14em] text-[#766F66] uppercase">
                  Fold I · Character
                </span>
              </div>
            </div>
          </div>

          {/* ─── RIGHT WING (Act 4: Story Arcs, Chapters & Script Beats) ─── */}
          <div
            className="leaf-right absolute top-0 bottom-0 left-full w-[94%] origin-left preserve-3d will-change-transform z-10 hidden md:block"
            style={{ transform: "rotateY(-172deg) translateZ(-3px)", opacity: 0 }}
          >
            {/* Inner Face (revealed when unfolded RIGHT) */}
            <div className="backface-hidden absolute inset-0 paper-surface border border-[#161412]/18 shadow-[18px_10px_34px_-18px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between border-b border-[#161412]/15 pb-2">
                  <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#C63A2A]">
                    構成 · Story Studio
                  </span>
                  <span className="font-mono text-[8px] text-[#766F66]">
                    ARC I / CH. 07
                  </span>
                </div>
                <h4 className="mt-3 font-display text-base font-semibold text-[#161412] tracking-[-0.01em]">
                  Rain Over Ward 9
                </h4>

                <div className="mt-4 space-y-3 font-sans text-[10px] leading-relaxed text-[#2D2925]">
                  <div className="border-l border-[#466385] pl-2.5">
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#466385]">
                      Panel 01 · Establishing
                    </p>
                    <p className="mt-0.5">
                      Heavy dusk rain blankets the erased skyline. Towers flicker where memories used to stand.
                    </p>
                  </div>
                  <div className="border-l border-[#161412]/35 pl-2.5">
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#5A554E]">
                      Panel 02 · Tension
                    </p>
                    <p className="mt-0.5">
                      Close on gloved fingers gripping a damp collar. Sirens drift three blocks below.
                    </p>
                  </div>
                  <div className="border-l border-[#161412]/35 pl-2.5">
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#5A554E]">
                      Panel 03 · Dialogue
                    </p>
                    <p className="mt-0.5 italic">
                      &ldquo;They erased the skyline from every ledger…&rdquo;
                    </p>
                  </div>
                  <div className="border-l border-[#C63A2A] pl-2.5">
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#C63A2A]">
                      Panel 04 · Turn
                    </p>
                    <p className="mt-0.5 font-medium">
                      Extreme eye close-up reflecting vermilion beacon. &ldquo;…except mine.&rdquo;
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#161412]/15 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.1em] text-[#766F66]">
                <span>Yjs CRDT · v1.4</span>
                <span>Human Approved</span>
              </div>

              <div
                aria-hidden="true"
                className="right-crease pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-[#161412]/22 to-transparent"
              />
            </div>
            {/* Outer Closed Back */}
            <div
              className="backface-hidden absolute inset-0 paper-surface border border-[#161412]/15"
              style={{ transform: "rotateY(180deg)" }}
            >
              <div className="h-full w-full p-5 flex flex-col justify-between">
                <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#766F66]">
                  Fold II · Script
                </span>
                <div className="flex justify-end">
                  <HankoSeal glyph="話" size="sm" />
                </div>
              </div>
            </div>
          </div>

          {/* ─── CENTER SPINE SHEET (Always Anchored) ─── */}
          <div className="leaf-center relative h-full w-full paper-surface border border-[#161412]/25 shadow-[0_26px_70px_-18px_rgba(0,0,0,0.75)] overflow-hidden z-10">
            <CropMarks color="#161412" />

            {/* Layer 1: Blank Manuscript Cover State (Act 1) */}
            <div className="layer-blank absolute inset-0 flex flex-col items-center justify-between p-7 text-[#161412]">
              <div className="w-full flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.16em] text-[#766F66]">
                <span>B4原稿</span>
                <span>NO. 001</span>
              </div>

              <div className="text-center space-y-3">
                <p className="font-jp text-[10px] tracking-[0.35em] text-[#766F66]">
                  創作原稿
                </p>
                <div className="font-display text-4xl sm:text-[42px] font-medium tracking-[0.22em] pl-[0.22em] text-[#161412]">
                  VERSE
                </div>
                <div className="mx-auto h-px w-10 bg-[#C63A2A]" />
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#5A554E]">
                  Blank Manuscript
                </p>
              </div>

              <div className="w-full flex items-center justify-between">
                <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#766F66]">
                  Scroll to unfold ↓
                </span>
                <HankoSeal glyph="創" size="sm" />
              </div>
            </div>

            {/* Layer 2: Mobile World + Character glimpse (subtle inset only < md so mobile sees every Act clearly) */}
            <div className="layer-mobile-world absolute inset-0 opacity-0 md:hidden">
              <img
                src="/images/act2-world-map.jpg"
                alt="World cartography sketch"
                className="h-full w-full object-cover mix-blend-multiply"
              />
            </div>
            <div className="layer-mobile-char absolute inset-0 opacity-0 md:hidden">
              <img
                src="/images/act3-character-sheet.jpg"
                alt="Character turnaround model sheet"
                className="h-full w-full object-cover mix-blend-multiply"
              />
            </div>

            {/* Layer 3: Rough Storyboard Name Pencils (Act 4) */}
            <div className="layer-storyboard absolute inset-0 opacity-0">
              <img
                src="/images/act4-storyboard-name.jpg"
                alt="Rough mangaka storyboard name draft"
                className="h-full w-full object-cover mix-blend-multiply"
              />
            </div>

            {/* Layer 4: Collaborator Annotations & Red-Pen Proof Marks (Act 5) */}
            <div className="layer-collab absolute inset-0 opacity-0">
              <ManuscriptAnnotations />
            </div>

            {/* Layer 5: Final Completed Inked Manga Page (Act 6) */}
            <div className="layer-final absolute inset-0 opacity-0 bg-[#F7F3EA]">
              <img
                src="/images/act6-final-manga-page.jpg"
                alt="Completed black-and-white Japanese manga page"
                className="h-full w-full object-cover"
              />
              <ManuscriptFinalDialogue />
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }
);
