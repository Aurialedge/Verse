"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Palette,
  PenTool,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import type { CreationMode, UserProfile } from "@verse/shared-types";
import { useVerseStore } from "@/stores/verse-store";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";
import { CREATION_MODE_META } from "@/components/verse/creation-mode-badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const CRAFTS: Array<{
  key: UserProfile["primaryCraft"];
  label: string;
  desc: string;
  icon: typeof BookOpen;
}> = [
  {
    key: "SOLO_CREATOR",
    label: "Solo Creator",
    desc: "Writing, art direction & layout",
    icon: PenTool,
  },
  {
    key: "WRITER",
    label: "Writer",
    desc: "Worlds, arcs, scenes & dialogue",
    icon: BookOpen,
  },
  {
    key: "ILLUSTRATOR",
    label: "Illustrator",
    desc: "Characters, backgrounds & panels",
    icon: Palette,
  },
  {
    key: "EDITOR",
    label: "Editor",
    desc: "Continuity, reviews & pacing",
    icon: UserCheck,
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const user = useVerseStore((s) => s.user);
  const updateProfile = useVerseStore((s) => s.updateProfile);

  const [displayName, setDisplayName] = React.useState(
    user?.displayName ?? "Ren Takahashi"
  );
  const [handle, setHandle] = React.useState(user?.handle ?? "ren.ink");
  const [bio, setBio] = React.useState(user?.bio ?? "");
  const [craft, setCraft] = React.useState<UserProfile["primaryCraft"]>(
    user?.primaryCraft ?? "SOLO_CREATOR"
  );
  const [defaultMode, setDefaultMode] = React.useState<CreationMode>(
    user?.defaultCreationMode ?? "LIMITED_AI"
  );

  const finish = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      displayName: displayName.trim() || "Creator",
      handle: handle.trim().replace(/^@/, "") || "creator",
      bio: bio.trim(),
      primaryCraft: craft,
      defaultCreationMode: defaultMode,
      onboardingCompleted: true,
    });
    toast.success("Profile configured — welcome to VERSE");
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <header className="h-14 border-b border-line px-6 flex items-center justify-between">
        <VerseLogo />
        <ThemeToggle />
      </header>

      <div className="mx-auto max-w-2xl px-5 py-12 lg:py-16">
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-accent">
          Studio Setup
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em]">
          Set up your creator profile
        </h1>
        <p className="mt-2 text-sm text-fg-secondary">
          You can adjust your craft, theme, and default creation mode anytime.
        </p>

        <form onSubmit={finish} className="mt-8 space-y-8">
          <section className="rounded-[12px] border border-line bg-surface p-6 space-y-4">
            <h2 className="text-sm font-semibold text-fg">Identity</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name">Display name</Label>
                <Input
                  id="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="handle">Handle</Label>
                <Input
                  id="handle"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="your.handle"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bio">Short bio (optional)</Label>
              <Textarea
                id="bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell collaborators what genres and styles you love building."
              />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-fg">Primary craft</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {CRAFTS.map((item) => {
                const Icon = item.icon;
                const active = craft === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setCraft(item.key)}
                    className={cn(
                      "flex items-start gap-3 rounded-[10px] border p-4 text-left transition-all cursor-pointer",
                      active
                        ? "border-accent bg-accent-soft"
                        : "border-line bg-surface hover:border-line-strong"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 mt-0.5 shrink-0",
                        active ? "text-accent" : "text-fg-muted"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-fg">{item.label}</p>
                      <p className="text-xs text-fg-secondary mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                    {active && (
                      <CheckCircle2 className="h-4 w-4 text-accent shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-fg">
              Default creation mode for new projects
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {(["CREATOR", "LIMITED_AI", "AI_ASSISTANCE"] as CreationMode[]).map(
                (m) => {
                  const meta = CREATION_MODE_META[m];
                  const Icon = meta.icon;
                  const active = defaultMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDefaultMode(m)}
                      className={cn(
                        "rounded-[10px] border p-4 text-left transition-all cursor-pointer",
                        active
                          ? "border-accent bg-accent-soft"
                          : "border-line bg-surface hover:border-line-strong"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          active ? "text-accent" : "text-fg-muted"
                        )}
                      />
                      <p className="mt-2.5 text-sm font-medium text-fg">
                        {meta.shortLabel}
                      </p>
                      <p className="mt-1 text-[11px] text-fg-secondary leading-snug">
                        {meta.tagline}
                      </p>
                    </button>
                  );
                }
              )}
            </div>
          </section>

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => router.push("/dashboard")}
            >
              Skip for now
            </Button>
            <Button type="submit" size="lg">
              Enter Dashboard
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
