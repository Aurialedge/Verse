"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useParams, useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronsUpDown,
  Compass,
  FolderKanban,
  Globe2,
  ImageIcon,
  LayoutGrid,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ProjectDetailDto } from "@verse/shared-types";
import { useVerseStore } from "@/stores/verse-store";
import { verseApi } from "@/lib/api/verse-api";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";
import { CreationModeBadge } from "@/components/verse/creation-mode-badge";
import { PresenceAvatarStack } from "@/components/verse/presence-avatar-stack";
import { CommandPalette } from "@/components/verse/command-palette";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  suffix: string;
  icon: typeof Compass;
}

const WORKSPACE_NAV: NavItem[] = [
  { label: "Overview", suffix: "", icon: Compass },
  { label: "Story Studio", suffix: "/story", icon: BookOpen },
  { label: "Characters", suffix: "/characters", icon: Users },
  { label: "World Building", suffix: "/world", icon: Globe2 },
  { label: "Locations", suffix: "/locations", icon: MapPin },
  { label: "Manga Pages", suffix: "/pages", icon: LayoutGrid },
  { label: "Visual Studio", suffix: "/visual-studio", icon: Sparkles },
  { label: "Assets", suffix: "/assets", icon: ImageIcon },
  { label: "Collaboration", suffix: "/collaboration", icon: FolderKanban },
  { label: "Settings", suffix: "/settings", icon: Settings },
];

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;
  const user = useVerseStore((s) => s.user);
  const collapsed = useVerseStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useVerseStore((s) => s.toggleSidebar);
  const setCommandPaletteOpen = useVerseStore((s) => s.setCommandPaletteOpen);

  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [liveProjects, setLiveProjects] = React.useState<ProjectDetailDto[]>([]);
  const [liveProject, setLiveProject] = React.useState<ProjectDetailDto | null>(null);

  React.useEffect(() => {
    let active = true;
    void Promise.all([
      verseApi.projects.get(projectId).catch(() => null),
      verseApi.projects.list().catch(() => []),
    ]).then(([current, all]) => {
      if (!active) return;
      if (current) setLiveProject(current);
      setLiveProjects(all);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  const projects = liveProjects;
  const project = liveProject ?? projects.find((p) => p.id === projectId);
  const basePath = `/projects/${projectId}`;

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav className="flex-1 space-y-0.5 px-2.5 py-3 overflow-y-auto">
      {WORKSPACE_NAV.map((item) => {
        const href = `${basePath}${item.suffix}`;
        const active =
          item.suffix === ""
            ? pathname === basePath
            : pathname.startsWith(href);
        const Icon = item.icon;
        const isCreatorLockedVisual =
          project?.creationMode === "CREATOR" && item.suffix === "/visual-studio";
        return (
          <Link
            key={item.suffix || "overview"}
            href={href}
            onClick={() => setMobileOpen(false)}
            title={isCollapsed ? item.label : undefined}
            className={cn(
            "group relative flex items-center gap-2.5 rounded-[3px] px-2.5 py-2 text-[13px] font-medium transition-colors",
            active
              ? "bg-accent-soft text-fg"
              : "text-fg-secondary hover:bg-subtle/70 hover:text-fg",
            isCollapsed && "justify-center px-0"
          )}
          >
            {active && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-accent" />
            )}
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                active ? "text-accent" : "text-fg-muted group-hover:text-fg-secondary"
              )}
            />
            {!isCollapsed && (
              <>
                <span className="truncate flex-1">{item.label}</span>
                {isCreatorLockedVisual && (
                  <span className="font-mono text-[9px] uppercase tracking-wider text-fg-muted">
                    REF
                  </span>
                )}
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-fg">
      <CommandPalette />

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col shrink-0 border-r border-line bg-surface sticky top-0 h-screen transition-[width] duration-200",
          collapsed ? "w-[60px]" : "w-[238px]"
        )}
      >
        <div
          className={cn(
            "h-12 flex items-center border-b border-line px-3",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link href="/dashboard" className="hover:opacity-90 transition-opacity">
            <VerseLogo compact={collapsed} />
          </Link>
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {/* Active Project Switcher Card */}
        {project && !collapsed && (
          <div className="px-3 pt-3 pb-2 border-b border-line">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="w-full flex items-center gap-2.5 rounded-md p-1.5 -mx-1.5 hover:bg-subtle/70 transition-colors text-left cursor-pointer">
                  <img
                    src={project.coverImage}
                    alt={project.title}
                    className="h-10 w-8 rounded object-cover border border-line-default shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-fg truncate">
                      {project.title}
                    </p>
                    <p className="text-[11px] text-fg-muted truncate">
                      {project.genre} · {project.readingDirection}
                    </p>
                  </div>
                  <ChevronsUpDown className="h-3.5 w-3.5 text-fg-muted shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-[220px]">
                <DropdownMenuLabel>Switch project</DropdownMenuLabel>
                {projects.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() => router.push(`/projects/${p.id}`)}
                  >
                    <img
                      src={p.coverImage}
                      alt={p.title}
                      className="h-6 w-5 rounded object-cover shrink-0"
                    />
                    <span className="truncate flex-1">{p.title}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => router.push("/projects/new")}>
                  <Plus className="h-3.5 w-3.5 text-accent" />
                  Create new project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="mt-2">
              <CreationModeBadge mode={project.creationMode} className="w-full justify-center py-1" />
            </div>
          </div>
        )}

        {renderNavLinks(collapsed)}

        <div className="border-t border-line p-2.5">
          {collapsed ? (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleSidebar}
              className="w-full"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
          ) : (
            <Link
              href="/dashboard"
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs text-fg-secondary hover:bg-subtle/70 hover:text-fg transition-colors"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-white shrink-0">
                {(user?.displayName ?? "RT")
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg">
                  {user?.displayName ?? "Creator"}
                </span>
                <span className="block truncate text-[10px] text-fg-muted">
                  All Projects
                </span>
              </span>
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-[2px]"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="flex flex-col h-full w-[264px] bg-surface border-r border-line-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-12 flex items-center justify-between border-b border-line px-3">
              <Link href="/dashboard">
                <VerseLogo />
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {project && (
              <div className="px-3 py-3 border-b border-line">
                <p className="text-sm font-semibold text-fg truncate">
                  {project.title}
                </p>
                <div className="mt-2">
                  <CreationModeBadge mode={project.creationMode} />
                </div>
              </div>
            )}
            {renderNavLinks(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-12 flex items-center justify-between gap-3 border-b border-line bg-canvas/85 backdrop-blur-md px-4 lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 text-xs text-fg-muted min-w-0">
              <Link href="/dashboard" className="hover:text-fg transition-colors hidden sm:inline">
                Studio
              </Link>
              <span className="hidden sm:inline">/</span>
              <span className="font-medium text-fg truncate">
                {project?.title ?? "Project"}
              </span>
              {project && (
                <CreationModeBadge
                  mode={project.creationMode}
                  compact
                  className="hidden sm:inline-flex"
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden md:flex items-center gap-2 h-8 rounded-md border border-line-default bg-surface px-2.5 text-xs text-fg-muted hover:border-line-strong hover:text-fg-secondary transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search…</span>
              <kbd className="ml-3 rounded border border-line-default bg-subtle px-1 py-0.5 font-mono text-[9px]">
                ⌘K
              </kbd>
            </button>
            {project && (
              <PresenceAvatarStack
                members={project.collaborators}
                className="hidden sm:flex mr-1"
              />
            )}
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
