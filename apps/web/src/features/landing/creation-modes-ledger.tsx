"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import {
  AI_CAPABILITIES,
  DEFAULT_CAPABILITIES_BY_MODE,
  type AiCapability,
  type CreationMode,
} from "@verse/shared-types";
import { CREATION_MODE_META } from "@/components/verse/creation-mode-badge";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { HankoSeal } from "@/features/landing/paper-grain";
import { cn } from "@/lib/utils";

const MODES: CreationMode[] = ["CREATOR", "LIMITED_AI", "AI_ASSISTANCE"];

const MODE_GLYPH: Record<CreationMode, string> = {
  CREATOR: "手",
  LIMITED_AI: "択",
  AI_ASSISTANCE: "共",
};

/**
 * Restrained print-monograph editorial ledger (zero rounded SaaS card grid)
 * demonstrating the 3 backend-enforced creation modes and 9 capability switches.
 */
export function CreationModesLedger() {
  const [selected, setSelected] = React.useState<CreationMode>("LIMITED_AI");
  const [caps, setCaps] = React.useState(DEFAULT_CAPABILITIES_BY_MODE.LIMITED_AI);

  const meta = CREATION_MODE_META[selected];
  const isLocked = selected !== "LIMITED_AI";

  const toggle = (key: AiCapability, next: boolean) => {
    if (isLocked) return;
    setCaps((prev) => ({ ...prev, [key]: next }));
  };

  return (
    <section
      id="modes"
      className="relative bg-canvas text-fg border-t border-line py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
        {/* Editorial Chapter Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-line-default">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-4">
              <HankoSeal glyph="規" size="sm" />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-fg-muted">
                Colophon · Project Creation Policies
              </span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-medium tracking-[-0.02em] leading-[1.12]">
              You decide where ink ends
              <br className="hidden sm:block" /> and machine begins.
            </h2>
          </div>

          <p className="max-w-sm text-sm text-fg-secondary leading-relaxed">
            Every VERSE project enforces one of three policies at the server
            authorization layer — not merely hidden in the interface.
          </p>
        </div>

        {/* Hairline Mode Selector Tabs */}
        <div className="grid grid-cols-1 md:grid-cols-3 border-b border-line-default">
          {MODES.map((mode, idx) => {
            const m = CREATION_MODE_META[mode];
            const active = selected === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setSelected(mode)}
                className={cn(
                  "group relative text-left py-6 px-1 md:px-6 transition-colors cursor-pointer",
                  idx > 0 && "md:border-l md:border-line",
                  active ? "text-fg" : "text-fg-secondary hover:text-fg"
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
                    0{idx + 1} · {m.tagline}
                  </span>
                  <span className="font-jp text-xs text-fg-muted">
                    {MODE_GLYPH[mode]}
                  </span>
                </div>
                <p className="font-display text-xl font-medium tracking-[-0.015em]">
                  {m.label}
                </p>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Mode Detail + Hairline 9-Capability Table */}
        <div className="grid lg:grid-cols-12 gap-12 pt-10 items-start">
          <div className="lg:col-span-4 space-y-5">
            <p className="text-sm text-fg-secondary leading-relaxed">
              {meta.description}
            </p>
            <div className="border-l-2 border-accent pl-4 py-1 text-xs text-fg-secondary space-y-1.5">
              <p className="font-medium text-fg">{meta.policyNote}</p>
              <p>
                Switching modes writes an immutable audit log entry, never
                deletes existing work, and safely cancels disallowed queued jobs.
              </p>
            </div>
            <div className="pt-2">
              <Button size="lg" asChild>
                <Link href={`/projects/new?mode=${selected}`}>
                  Begin in {meta.label}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-8">
            {isLocked && (
              <div className="mb-4 flex items-center gap-2.5 border-b border-line pb-3 text-xs text-fg-secondary">
                <Lock className="h-3.5 w-3.5 text-accent shrink-0" />
                <span>
                  {selected === "CREATOR"
                    ? "All 9 capabilities are strictly locked OFF under Creator Mode on the backend."
                    : "All 9 capabilities are active under AI Assistance Mode. Human approval is always required."}
                </span>
              </div>
            )}

            <div className="divide-y divide-line border-t border-b border-line">
              {AI_CAPABILITIES.map((cap, idx) => {
                const checked =
                  selected === "CREATOR"
                    ? false
                    : selected === "AI_ASSISTANCE"
                      ? true
                      : caps[cap.key];
                return (
                  <div
                    key={cap.key}
                    className="flex items-center justify-between gap-6 py-3.5"
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span className="font-mono text-[10px] text-fg-muted w-5 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-fg">
                          {cap.label}
                        </p>
                        <p className="text-xs text-fg-secondary mt-0.5">
                          {cap.description}
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={checked}
                      disabled={isLocked}
                      onCheckedChange={(v) => toggle(cap.key, v)}
                      aria-label={cap.label}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
