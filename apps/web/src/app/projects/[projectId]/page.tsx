"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Globe2,
  ImageIcon,
  LayoutGrid,
  MapPin,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  AI_CAPABILITIES,
  type ActivityEntryDto,
  type ProjectDetailDto,
} from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import {
  CREATION_MODE_META,
  CreationModeBadge,
} from "@/components/verse/creation-mode-badge";
import { PresenceAvatarStack } from "@/components/verse/presence-avatar-stack";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/utils";

export default function ProjectOverviewPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = React.useState<ProjectDetailDto | null>(null);
  const [projectActivity, setProjectActivity] = React.useState<ActivityEntryDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [proj, acts] = await Promise.all([
        verseApi.projects.get(projectId),
        verseApi.projects.activity(projectId).catch(() => []),
      ]);
      setProject(proj);
      setProjectActivity(acts);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setError("Please sign in to access this project workspace.");
      } else {
        setError(err instanceof Error ? err.message : "Failed to load project.");
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1240px] px-5 py-7 lg:px-8 space-y-6">
        <div className="h-52 animate-pulse rounded-[14px] border border-line bg-surface/60" />
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-[10px] border border-line bg-surface/60" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 space-y-5 text-center">
        {error && <ApiErrorBanner message={error} onRetry={load} />}
        <h1 className="font-display text-2xl font-semibold">Project unavailable</h1>
        <p className="text-sm text-fg-secondary">
          Sign in and open or create a project stored in PostgreSQL.
        </p>
        <div className="flex justify-center gap-2">
          <Button variant="secondary" asChild>
            <Link href="/login">Sign In</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const modeMeta = CREATION_MODE_META[project.creationMode];
  const enabledCaps = AI_CAPABILITIES.filter((cap) =>
    project.creationMode === "CREATOR"
      ? false
      : project.creationMode === "AI_ASSISTANCE"
        ? true
        : project.aiCapabilities[cap.key]
  );

  const stats = [
    { label: "Story Arcs", value: project.counts.arcs, href: "story" },
    { label: "Chapters", value: project.counts.chapters, href: "story" },
    { label: "Scenes", value: project.counts.scenes, href: "story" },
    { label: "Characters", value: project.counts.characters, href: "characters" },
    { label: "Locations", value: project.counts.locations, href: "locations" },
    { label: "Manga Pages", value: project.counts.pages, href: "pages" },
  ];

  const shortcuts = [
    {
      title: "Story Studio",
      desc: "Arcs, chapters, scenes, dialogue & reviews",
      href: `/projects/${project.id}/story`,
      icon: BookOpen,
      phase: "Phase 2",
    },
    {
      title: "Character Studio",
      desc: "Profiles, traits, relationships & reference sheets",
      href: `/projects/${project.id}/characters`,
      icon: Users,
      phase: "Phase 2",
    },
    {
      title: "World Building",
      desc: project.worldName || "Universe rules, lore, factions & timelines",
      href: `/projects/${project.id}/world`,
      icon: Globe2,
      phase: "Phase 2",
    },
    {
      title: "Locations",
      desc: "Settings, atmosphere notes & scene references",
      href: `/projects/${project.id}/locations`,
      icon: MapPin,
      phase: "Phase 2",
    },
    {
      title: "Visual Studio",
      desc:
        project.creationMode === "CREATOR"
          ? "AI generation disabled · reference viewer only"
          : "Prompts, references, variations & approval queue",
      href: `/projects/${project.id}/visual-studio`,
      icon: Sparkles,
      phase: "Phase 5",
    },
    {
      title: "Manga Composer",
      desc: "Panel layouts, crop, speech bubbles & PDF export",
      href: `/projects/${project.id}/pages`,
      icon: LayoutGrid,
      phase: "Phase 5",
    },
  ];

  return (
    <div className="mx-auto max-w-[1240px] px-5 py-7 lg:px-8 space-y-8">
      {/* Hero Banner */}
      <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
        <div className="grid md:grid-cols-12">
          <div className="md:col-span-4 lg:col-span-3 relative aspect-[4/3] md:aspect-auto md:min-h-[200px] overflow-hidden bg-elevated">
            <img
              src={project.coverImage}
              alt={project.title}
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="md:col-span-8 lg:col-span-9 p-6 lg:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <CreationModeBadge mode={project.creationMode} />
                <Badge variant="neutral">{project.genre}</Badge>
                <Badge variant="neutral">{project.readingDirection}</Badge>
                <Badge variant="neutral">{project.status}</Badge>
              </div>
              <h1 className="font-display text-3xl lg:text-[34px] font-semibold tracking-[-0.025em]">
                {project.title}
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm text-fg-secondary leading-relaxed">
                {project.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-line">
              <div className="flex items-center gap-4">
                <PresenceAvatarStack members={project.collaborators} />
                <span className="text-xs text-fg-secondary">
                  {project.collaborators.length} collaborator
                  {project.collaborators.length === 1 ? "" : "s"} · Updated{" "}
                  {formatRelativeTime(project.updatedAt)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" asChild>
                  <Link href={`/projects/${project.id}/settings`}>
                    <Settings className="h-3.5 w-3.5" />
                    Policy & Settings
                  </Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href={`/projects/${project.id}/story`}>
                    Open Story Studio
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Numeric Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={`/projects/${project.id}/${s.href}`}
            className="rounded-[10px] border border-line bg-surface p-4 hover:border-line-strong transition-colors"
          >
            <p className="font-display text-2xl font-semibold tabular-nums text-fg">
              {s.value}
            </p>
            <p className="mt-0.5 text-xs text-fg-muted">{s.label}</p>
          </Link>
        ))}
      </section>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Modules Grid */}
        <section className="lg:col-span-8 space-y-4">
          <h2 className="font-display text-lg font-semibold tracking-[-0.015em]">
            Workspace Modules
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group rounded-[10px] border border-line bg-surface p-4 transition-all hover:border-line-strong hover:bg-elevated/60"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border border-line-default bg-elevated text-accent">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-[10px] text-fg-muted">
                      {item.phase}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-fg flex items-center justify-between">
                    {item.title}
                    <ArrowRight className="h-3.5 w-3.5 text-fg-muted group-hover:text-accent transition-colors" />
                  </h3>
                  <p className="mt-1 text-xs text-fg-secondary leading-relaxed">
                    {item.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Active Policy & Recent Activity */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-[12px] border border-line bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-fg">
                <ShieldCheck className="h-4 w-4 text-accent" />
                Active AI Policy
              </span>
              <Link
                href={`/projects/${project.id}/settings`}
                className="text-[11px] text-accent hover:underline"
              >
                Edit
              </Link>
            </div>
            <p className="text-xs text-fg-secondary leading-relaxed">
              {modeMeta.policyNote}
            </p>
            <div className="pt-2 border-t border-line flex flex-wrap gap-1.5">
              {enabledCaps.length === 0 ? (
                <span className="text-xs text-creator font-medium">
                  0 / 9 AI capabilities enabled (Pure manual)
                </span>
              ) : (
                enabledCaps.slice(0, 5).map((cap) => (
                  <Badge key={cap.key} variant="neutral" className="text-[10px]">
                    {cap.label}
                  </Badge>
                ))
              )}
              {enabledCaps.length > 5 && (
                <Badge variant="neutral" className="text-[10px]">
                  +{enabledCaps.length - 5} more
                </Badge>
              )}
            </div>
          </div>

          <div className="rounded-[12px] border border-line bg-surface overflow-hidden">
            <div className="border-b border-line px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-fg">Project Activity</span>
              <ImageIcon className="h-3.5 w-3.5 text-fg-muted" />
            </div>
            {projectActivity.length === 0 ? (
              <p className="px-4 py-6 text-xs text-fg-muted">
                No activity recorded yet for this project.
              </p>
            ) : (
              <div className="divide-y divide-line">
                {projectActivity.map((item) => (
                  <div key={item.id} className="px-4 py-3 text-xs">
                    <p className="text-fg-secondary">
                      <span className="font-medium text-fg">
                        {item.actorName}
                      </span>{" "}
                      <span className="font-mono text-[11px] text-accent">
                        {item.actionType}
                      </span>{" "}
                      <span className="font-medium text-fg">{item.targetType}</span>
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-fg-muted">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
