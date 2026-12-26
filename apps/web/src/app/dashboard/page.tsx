"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  Clock,
  FolderPlus,
  Layers,
  Mail,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CreationMode } from "@verse/shared-types";
import { useVerseStore } from "@/stores/verse-store";
import { PROJECT_TEMPLATES } from "@/lib/seed-data";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";
import { CreationModeBadge } from "@/components/verse/creation-mode-badge";
import { PresenceAvatarStack } from "@/components/verse/presence-avatar-stack";
import { CommandPalette } from "@/components/verse/command-palette";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn, formatRelativeTime } from "@/lib/utils";

const MODE_FILTERS: Array<{ value: "ALL" | CreationMode; label: string }> = [
  { value: "ALL", label: "All Modes" },
  { value: "CREATOR", label: "Creator" },
  { value: "LIMITED_AI", label: "Limited AI" },
  { value: "AI_ASSISTANCE", label: "AI Assist" },
];

export default function DashboardPage() {
  const router = useRouter();
  const user = useVerseStore((s) => s.user);
  const projects = useVerseStore((s) => s.projects);
  const invitations = useVerseStore((s) => s.invitations);
  const activity = useVerseStore((s) => s.activity);
  const respondInvitation = useVerseStore((s) => s.respondInvitation);
  const setCommandPaletteOpen = useVerseStore((s) => s.setCommandPaletteOpen);

  const [search, setSearch] = React.useState("");
  const [modeFilter, setModeFilter] = React.useState<"ALL" | CreationMode>("ALL");
  const [genreFilter, setGenreFilter] = React.useState<string>("ALL");

  const genres = React.useMemo(
    () => ["ALL", ...Array.from(new Set(projects.map((p) => p.genre)))],
    [projects]
  );

  const pendingInvites = invitations.filter((i) => i.status === "PENDING");

  const filteredProjects = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (modeFilter !== "ALL" && p.creationMode !== modeFilter) return false;
      if (genreFilter !== "ALL" && p.genre !== genreFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.genre.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [projects, search, modeFilter, genreFilter]);

  const handleInvite = (id: string, status: "ACCEPTED" | "DECLINED", title: string) => {
    respondInvitation(id, status);
    if (status === "ACCEPTED") {
      toast.success(`Joined "${title}"`);
    } else {
      toast.info(`Declined invitation to "${title}"`);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <CommandPalette />

      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-4 px-5 lg:px-8">
          <div className="flex items-center gap-6">
            <Link href="/dashboard">
              <VerseLogo />
            </Link>
            <nav className="hidden md:flex items-center gap-4 text-xs font-medium">
              <Link href="/dashboard" className="text-fg">
                Projects
              </Link>
              <Link
                href="/"
                className="text-fg-secondary hover:text-fg transition-colors"
              >
                Overview Site
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2 h-8 rounded-md border border-line-default bg-surface px-2.5 text-xs text-fg-muted hover:border-line-strong hover:text-fg-secondary transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Jump to…</span>
              <kbd className="ml-3 rounded border border-line-default bg-subtle px-1 py-0.5 font-mono text-[9px]">
                ⌘K
              </kbd>
            </button>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              onClick={() =>
                toast.info(
                  pendingInvites.length > 0
                    ? `You have ${pendingInvites.length} pending project invitation(s).`
                    : "You're all caught up."
                )
              }
              className="relative"
            >
              <Bell className="h-4 w-4" />
              {pendingInvites.length > 0 && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-accent" />
              )}
            </Button>
            <Button size="sm" asChild>
              <Link href="/projects/new">
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Project</span>
              </Link>
            </Button>
            <Link
              href="/onboarding"
              title={user?.displayName ?? "Creator profile"}
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-white ring-1 ring-white/10"
            >
              {(user?.displayName ?? "RT")
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-5 py-8 lg:px-8 lg:py-10 space-y-10">
        {/* Greeting Row */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-fg-muted">
              Creator Workspace · Phase 1 Preview
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.025em]">
              Welcome back, {user?.displayName.split(" ")[0] ?? "Creator"}
            </h1>
            <p className="mt-1 text-sm text-fg-secondary">
              {projects.length} active universe{projects.length === 1 ? "" : "s"} ·{" "}
              {pendingInvites.length} pending invitation
              {pendingInvites.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="secondary" size="sm" asChild>
              <Link href="/projects/new?mode=CREATOR">Start Manual Project</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/projects/new">
                <FolderPlus className="h-3.5 w-3.5" />
                Create Manga Project
              </Link>
            </Button>
          </div>
        </section>

        {/* Search & Filter Toolbar */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-line pb-5">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-fg-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by title, genre, or premise..."
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-line-default bg-surface p-0.5">
              {MODE_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setModeFilter(f.value)}
                  className={cn(
                    "rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    modeFilter === f.value
                      ? "bg-elevated text-fg"
                      : "text-fg-secondary hover:text-fg"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              aria-label="Filter by genre"
              className="h-8 rounded-md border border-line-default bg-surface px-2.5 text-xs text-fg focus:outline-none focus:border-accent cursor-pointer"
            >
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g === "ALL" ? "All Genres" : g}
                </option>
              ))}
            </select>
          </div>
        </section>

        <div className="grid gap-8 xl:grid-cols-12 items-start">
          {/* Primary Column: Projects & Templates */}
          <div className="xl:col-span-8 space-y-10">
            {/* Projects Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold tracking-[-0.015em]">
                  Your Projects
                </h2>
                <span className="font-mono text-[11px] text-fg-muted">
                  {filteredProjects.length} shown
                </span>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="rounded-[12px] border border-dashed border-line-strong bg-surface/50 px-6 py-14 text-center">
                  <BookOpen className="mx-auto h-6 w-6 text-fg-muted" />
                  <p className="mt-3 text-sm font-medium text-fg">
                    No matching manga projects
                  </p>
                  <p className="mt-1 text-xs text-fg-secondary">
                    Adjust your search filters or create a brand new universe.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-5"
                    onClick={() => {
                      setSearch("");
                      setModeFilter("ALL");
                      setGenreFilter("ALL");
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProjects.map((project) => (
                    <Link
                      key={project.id}
                      href={`/projects/${project.id}`}
                      className="group flex flex-col overflow-hidden rounded-[12px] border border-line bg-surface transition-all hover:border-line-strong hover:bg-elevated/40"
                    >
                      <div className="relative aspect-[3/3.4] overflow-hidden bg-elevated">
                        <img
                          src={project.coverImage}
                          alt={project.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                        <div className="absolute top-2.5 left-2.5">
                          <CreationModeBadge mode={project.creationMode} compact />
                        </div>
                        <div className="absolute top-2.5 right-2.5">
                          <Badge
                            variant="neutral"
                            className="bg-black/60 border-white/15 text-white/90 backdrop-blur-sm text-[10px]"
                          >
                            {project.role}
                          </Badge>
                        </div>
                        <div className="absolute bottom-3 left-3 right-3">
                          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/70">
                            {project.genre} · {project.readingDirection}
                          </p>
                          <h3 className="font-display text-lg font-semibold text-white leading-tight mt-0.5 truncate">
                            {project.title}
                          </h3>
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-3.5 gap-3">
                        <p className="text-xs text-fg-secondary line-clamp-2 leading-relaxed">
                          {project.description}
                        </p>

                        <div className="flex items-center justify-between pt-2 border-t border-line text-[11px] text-fg-muted">
                          <span className="flex items-center gap-1.5 font-mono tabular-nums">
                            <Layers className="h-3 w-3" />
                            {project.counts.chapters} ch · {project.counts.pages} pg
                          </span>
                          <PresenceAvatarStack
                            members={project.collaborators}
                            max={3}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-fg-muted">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatRelativeTime(project.updatedAt)}
                          </span>
                          {project.counts.pendingReviews > 0 ? (
                            <span className="text-limited font-medium">
                              {project.counts.pendingReviews} to review
                            </span>
                          ) : (
                            <span className="text-creator">Up to date</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}

                  {/* Quick Create Tile */}
                  <Link
                    href="/projects/new"
                    className="group flex flex-col items-center justify-center rounded-[12px] border border-dashed border-line-default bg-surface/40 p-8 text-center transition-colors hover:border-accent hover:bg-accent-soft/40 min-h-[280px]"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line-default bg-elevated text-fg-secondary group-hover:border-accent group-hover:text-accent transition-colors">
                      <Plus className="h-5 w-5" />
                    </span>
                    <p className="mt-4 text-sm font-semibold text-fg">
                      Create new project
                    </p>
                    <p className="mt-1 text-xs text-fg-secondary max-w-[180px]">
                      Choose genre, reading direction, and AI policy.
                    </p>
                  </Link>
                </div>
              )}
            </section>

            {/* Templates Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold tracking-[-0.015em]">
                  Start from a Template
                </h2>
                <span className="text-xs text-fg-muted">
                  Pre-configured world & mode presets
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {PROJECT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() =>
                      router.push(`/projects/new?template=${tpl.id}`)
                    }
                    className="group text-left rounded-[10px] border border-line bg-surface p-3 transition-all hover:border-line-strong hover:bg-elevated/60 cursor-pointer"
                  >
                    <div className="relative h-24 w-full overflow-hidden rounded-md bg-elevated mb-3">
                      <img
                        src={tpl.coverImage}
                        alt={tpl.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <p className="text-xs font-semibold text-fg truncate">
                      {tpl.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-fg-secondary line-clamp-2">
                      {tpl.description}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-fg-muted">
                        {tpl.suggestedMode.replace("_", " ")}
                      </span>
                      <ArrowRight className="h-3 w-3 text-fg-muted group-hover:text-accent transition-colors" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Side Column: Invitations & Recent Activity */}
          <aside className="xl:col-span-4 space-y-6">
            {/* Pending Invitations */}
            <section className="rounded-[12px] border border-line bg-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-accent" />
                  <h2 className="text-sm font-semibold text-fg">
                    Pending Invitations
                  </h2>
                </div>
                <Badge variant={pendingInvites.length > 0 ? "accent" : "neutral"}>
                  {pendingInvites.length}
                </Badge>
              </div>

              {pendingInvites.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-fg-muted">
                  No pending invitations right now.
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {pendingInvites.map((inv) => (
                    <div key={inv.id} className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <img
                          src={inv.projectCover}
                          alt={inv.projectTitle}
                          className="h-11 w-9 rounded object-cover border border-line-default shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-fg truncate">
                            {inv.projectTitle}
                          </p>
                          <p className="text-xs text-fg-secondary">
                            {inv.invitedBy} invited you as{" "}
                            <span className="font-medium text-fg">
                              {inv.role}
                            </span>
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <CreationModeBadge mode={inv.creationMode} compact />
                            <span className="text-[10px] text-fg-muted">
                              {formatRelativeTime(inv.invitedAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="xs"
                          className="flex-1"
                          onClick={() =>
                            handleInvite(inv.id, "ACCEPTED", inv.projectTitle)
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept
                        </Button>
                        <Button
                          size="xs"
                          variant="secondary"
                          className="flex-1"
                          onClick={() =>
                            handleInvite(inv.id, "DECLINED", inv.projectTitle)
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          Decline
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activity */}
            <section className="rounded-[12px] border border-line bg-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-fg-secondary" />
                  <h2 className="text-sm font-semibold text-fg">
                    Recent Activity
                  </h2>
                </div>
              </div>
              <div className="divide-y divide-line">
                {activity.slice(0, 6).map((item) => (
                  <div key={item.id} className="flex items-start gap-3 px-4 py-3.5">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-white shrink-0 mt-0.5"
                      style={{ backgroundColor: item.actorColor }}
                    >
                      {item.actorInitials}
                    </span>
                    <div className="min-w-0 flex-1 text-xs leading-relaxed">
                      <p className="text-fg-secondary">
                        <span className="font-medium text-fg">
                          {item.actorName}
                        </span>{" "}
                        {item.action}{" "}
                        <span className="font-medium text-fg">
                          {item.target}
                        </span>
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-fg-muted">
                        {item.projectTitle} · {formatRelativeTime(item.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
