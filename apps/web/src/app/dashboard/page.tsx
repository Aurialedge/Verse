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
  Copy,
  FolderPlus,
  LayoutGrid,
  Layers,
  List,
  LogOut,
  Mail,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  CreationMode,
  ProjectDetailDto,
  ProjectSummary,
  UserProfile,
} from "@verse/shared-types";
import { useVerseStore } from "@/stores/verse-store";
import { apiBootstrap, verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";
import { CreationModeBadge } from "@/components/verse/creation-mode-badge";
import { PresenceAvatarStack } from "@/components/verse/presence-avatar-stack";
import { CommandPalette } from "@/components/verse/command-palette";
import { EmptyState } from "@/components/verse/empty-state";
import { ConfirmDialog } from "@/components/verse/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, formatRelativeTime } from "@/lib/utils";

const MODE_FILTERS: Array<{ value: "ALL" | CreationMode; label: string }> = [
  { value: "ALL", label: "All Modes" },
  { value: "CREATOR", label: "Creator" },
  { value: "LIMITED_AI", label: "Limited AI" },
  { value: "AI_ASSISTANCE", label: "AI Assist" },
];

type SortKey = "updated" | "title" | "chapters";

export default function DashboardPage() {
  const router = useRouter();
  const storeUser = useVerseStore((s) => s.user);
  const invitations = useVerseStore((s) => s.invitations);
  const activity = useVerseStore((s) => s.activity);
  const respondInvitation = useVerseStore((s) => s.respondInvitation);
  const duplicateProject = useVerseStore((s) => s.duplicateProject);
  const storeLogout = useVerseStore((s) => s.logout);
  const resetPreviewData = useVerseStore((s) => s.resetPreviewData);
  const setCommandPaletteOpen = useVerseStore((s) => s.setCommandPaletteOpen);

  const [liveUser, setLiveUser] = React.useState<UserProfile | null>(null);
  const [liveProjects, setLiveProjects] = React.useState<ProjectDetailDto[]>([]);
  const [loadingLive, setLoadingLive] = React.useState(true);
  const [unauthenticated, setUnauthenticated] = React.useState(false);

  const loadDashboard = React.useCallback(async () => {
    setLoadingLive(true);
    try {
      const [meRes, projList] = await Promise.all([
        verseApi.auth.me(),
        verseApi.projects.list(),
      ]);
      setLiveUser(meRes.user);
      setLiveProjects(projList);
      setUnauthenticated(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setUnauthenticated(true);
      } else {
        toast.error(err instanceof Error ? err.message : "Failed to load projects.");
      }
    } finally {
      setLoadingLive(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const user = liveUser ?? storeUser;
  const projects = liveProjects as unknown as ProjectSummary[];
  const deleteProject = async (id: string, title: string) => {
    try {
      await verseApi.projects.delete(id, title);
      setLiveProjects((prev) => prev.filter((p) => p.id !== id));
      toast.success(`Deleted "${title}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  };
  const logout = () => {
    void verseApi.auth.logout().catch(() => undefined);
    storeLogout();
  };

  const templates = React.useMemo(() => apiBootstrap.getProjectTemplates(), []);

  const [search, setSearch] = React.useState("");
  const [modeFilter, setModeFilter] = React.useState<"ALL" | CreationMode>("ALL");
  const [genreFilter, setGenreFilter] = React.useState<string>("ALL");
  const [sortBy, setSortBy] = React.useState<SortKey>("updated");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
  const [pendingDelete, setPendingDelete] = React.useState<ProjectSummary | null>(null);

  const genres = React.useMemo(
    () => ["ALL", ...Array.from(new Set(projects.map((p) => p.genre)))],
    [projects]
  );

  const pendingInvites = invitations.filter((i) => i.status === "PENDING");

  const filteredProjects = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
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

    return [...list].sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "chapters") return b.counts.chapters - a.counts.chapters;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [projects, search, modeFilter, genreFilter, sortBy]);

  const handleInvite = (id: string, status: "ACCEPTED" | "DECLINED", title: string) => {
    respondInvitation(id, status);
    if (status === "ACCEPTED") toast.success(`Joined "${title}"`);
    else toast.info(`Declined invitation to "${title}"`);
  };

  const userInitials = (user?.displayName ?? "RT")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <CommandPalette />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.title}"?`}
        description="This removes the project and its local preview metadata from your workspace. This action cannot be undone."
        confirmLabel="Delete project"
        requireMatchText={pendingDelete?.title}
        onConfirm={() => {
          if (!pendingDelete) return;
          void deleteProject(pendingDelete.id, pendingDelete.title);
          setPendingDelete(null);
        }}
      />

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

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="Account menu"
                  className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-white ring-1 ring-white/10 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {userInitials}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  <p className="font-semibold text-fg truncate">
                    {user?.displayName ?? "Creator"}
                  </p>
                  <p className="text-[10px] text-fg-muted truncate">
                    {user?.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => router.push("/onboarding")}>
                  <User className="h-3.5 w-3.5 text-fg-secondary" />
                  Profile & Craft Setup
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    resetPreviewData();
                    toast.success("Sample preview workspace restored");
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5 text-fg-secondary" />
                  Reset sample data
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-danger focus:text-danger"
                  onSelect={() => {
                    logout();
                    toast.success("Signed out");
                    router.push("/login");
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-5 py-8 lg:px-8 lg:py-10 space-y-10">
        {/* Greeting Row */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-fg-muted">
              Creator Workspace · Live PostgreSQL API
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.025em]">
              Welcome back, {user?.displayName.split(" ")[0] ?? "Creator"}
            </h1>
            <p className="mt-1 text-sm text-fg-secondary">
              {loadingLive
                ? "Loading your universes from PostgreSQL…"
                : `${projects.length} active universe${projects.length === 1 ? "" : "s"} · ${pendingInvites.length} pending invitation${pendingInvites.length === 1 ? "" : "s"}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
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

        {/* Search, Filters, Sort & View Toggle */}
        <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-line pb-5">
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
            <div className="inline-flex flex-wrap rounded-[3px] border border-line-default bg-surface p-0.5 max-w-full">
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

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort projects"
              className="h-8 rounded-md border border-line-default bg-surface px-2.5 text-xs text-fg focus:outline-none focus:border-accent cursor-pointer"
            >
              <option value="updated">Sort: Recently updated</option>
              <option value="title">Sort: Title A–Z</option>
              <option value="chapters">Sort: Most chapters</option>
            </select>

            <div className="inline-flex flex-wrap rounded-[3px] border border-line-default bg-surface p-0.5 max-w-full">
              <button
                aria-label="Grid view"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "rounded p-1.5 transition-colors cursor-pointer",
                  viewMode === "grid"
                    ? "bg-elevated text-fg"
                    : "text-fg-muted hover:text-fg"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                aria-label="List view"
                onClick={() => setViewMode("list")}
                className={cn(
                  "rounded p-1.5 transition-colors cursor-pointer",
                  viewMode === "list"
                    ? "bg-elevated text-fg"
                    : "text-fg-muted hover:text-fg"
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        <div className="grid gap-8 xl:grid-cols-12 items-start">
          {/* Primary Column: Projects & Templates */}
          <div className="xl:col-span-8 space-y-10">
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold tracking-[-0.015em]">
                  Your Projects
                </h2>
                <span className="font-mono text-[11px] text-fg-muted">
                  {filteredProjects.length} shown
                </span>
              </div>

              {unauthenticated ? (
                <EmptyState
                  icon={BookOpen}
                  title="Sign in to open your live studio"
                  description="Your manga projects, story scenes, characters, assets, and pages are persisted securely in PostgreSQL."
                  action={
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="sm" asChild>
                        <Link href="/signup">Create Account</Link>
                      </Button>
                      <Button size="sm" asChild>
                        <Link href="/login">Sign In</Link>
                      </Button>
                    </div>
                  }
                />
              ) : filteredProjects.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No matching manga projects"
                  description="Adjust your search filters or create a brand new universe with your preferred AI creation policy."
                  action={
                    <div className="flex items-center gap-2">
                      {(search || modeFilter !== "ALL" || genreFilter !== "ALL") && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSearch("");
                            setModeFilter("ALL");
                            setGenreFilter("ALL");
                          }}
                        >
                          Clear filters
                        </Button>
                      )}
                      <Button size="sm" asChild>
                        <Link href="/projects/new">Create Project</Link>
                      </Button>
                    </div>
                  }
                />
              ) : viewMode === "grid" ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProjects.map((project) => (
                    <div
                      key={project.id}
                      className="group relative flex flex-col overflow-hidden rounded-[4px] border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_18px_36px_-22px_rgba(0,0,0,0.65)]"
                    >
                      <Link href={`/projects/${project.id}`} className="flex flex-col flex-1">
                        <div className="relative aspect-[3/3.6] overflow-hidden bg-elevated">
                          {/* Subtle Tankōbon book-spine crease shadow */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/45 via-white/10 to-transparent z-[2]"
                          />
                          <img
                            src={project.coverImage}
                            alt={project.title}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                          <div className="absolute top-2.5 left-2.5">
                            <CreationModeBadge mode={project.creationMode} compact overlay />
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
                            <PresenceAvatarStack members={project.collaborators} max={3} />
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

                      {/* Card Context Menu */}
                      <div className="absolute top-2.5 right-2.5 z-10">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              aria-label={`Actions for ${project.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-black/60 text-white/90 backdrop-blur-sm hover:bg-black/80 transition-colors cursor-pointer"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onSelect={() => router.push(`/projects/${project.id}`)}
                            >
                              <ArrowRight className="h-3.5 w-3.5 text-fg-secondary" />
                              Open workspace
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() =>
                                router.push(`/projects/${project.id}/settings`)
                              }
                            >
                              <Settings className="h-3.5 w-3.5 text-fg-secondary" />
                              Settings & AI policy
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => {
                                const copy = duplicateProject(project.id);
                                if (copy) toast.success(`Duplicated as "${copy.title}"`);
                              }}
                            >
                              <Copy className="h-3.5 w-3.5 text-fg-secondary" />
                              Duplicate project
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-danger focus:text-danger"
                              onSelect={() => setPendingDelete(project)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete project
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  ))}

                  {/* Quick Create Bar — styled like opening a blank manuscript */}
                  <Link
                    href="/projects/new"
                    className="sm:col-span-2 lg:col-span-3 group flex items-center justify-between gap-4 rounded-[4px] border border-dashed border-line-strong bg-surface/50 px-5 py-4 transition-colors hover:border-accent hover:bg-accent-soft/40"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line-default bg-elevated text-fg-secondary group-hover:border-accent group-hover:text-accent transition-colors">
                        <Plus className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-fg">
                          Create a new manga project
                        </p>
                        <p className="text-xs text-fg-secondary truncate">
                          Choose genre, reading direction, cover art, and Creator / Limited AI / AI Assistance policy.
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-fg-muted group-hover:text-accent shrink-0 transition-colors" />
                  </Link>
                </div>
              ) : (
                <div className="overflow-hidden rounded-[12px] border border-line bg-surface divide-y divide-line">
                  {filteredProjects.map((project) => (
                    <div
                      key={project.id}
                      className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-elevated/50 transition-colors"
                    >
                      <Link
                        href={`/projects/${project.id}`}
                        className="flex items-center gap-3.5 min-w-0 flex-1"
                      >
                        <img
                          src={project.coverImage}
                          alt={project.title}
                          className="h-12 w-9 rounded object-cover border border-line-default shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-fg truncate">
                              {project.title}
                            </p>
                            <CreationModeBadge mode={project.creationMode} compact />
                          </div>
                          <p className="text-xs text-fg-secondary truncate mt-0.5">
                            {project.genre} · {project.counts.chapters} chapters ·{" "}
                            {project.counts.pages} pages · Updated{" "}
                            {formatRelativeTime(project.updatedAt)}
                          </p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-3 shrink-0">
                        <PresenceAvatarStack
                          members={project.collaborators}
                          max={3}
                          className="hidden sm:flex"
                        />
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Settings for ${project.title}`}
                          asChild
                        >
                          <Link href={`/projects/${project.id}/settings`}>
                            <Settings className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${project.title}`}
                          onClick={() => setPendingDelete(project)}
                          className="text-fg-muted hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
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
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => router.push(`/projects/new?template=${tpl.id}`)}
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
                  All caught up — no pending invitations.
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
                            <span className="font-medium text-fg">{inv.role}</span>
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

            <section className="rounded-[12px] border border-line bg-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-fg-secondary" />
                  <h2 className="text-sm font-semibold text-fg">
                    Recent Activity
                  </h2>
                </div>
              </div>
              {activity.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-fg-muted">
                  No recent activity recorded yet.
                </p>
              ) : (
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
                          <span className="font-medium text-fg">{item.actorName}</span>{" "}
                          {item.action}{" "}
                          <span className="font-medium text-fg">{item.target}</span>
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-fg-muted">
                          {item.projectTitle} · {formatRelativeTime(item.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
