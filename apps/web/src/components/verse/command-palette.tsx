"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  BookOpen,
  FolderPlus,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useVerseStore } from "@/stores/verse-store";

export function CommandPalette() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const open = useVerseStore((s) => s.commandPaletteOpen);
  const setOpen = useVerseStore((s) => s.setCommandPaletteOpen);
  const projects = useVerseStore((s) => s.projects);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-[2px] pt-[14vh] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-[14px] border border-line-default bg-elevated shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Command Menu" className="w-full">
          <div className="flex items-center gap-2.5 border-b border-line px-3.5">
            <Search className="h-4 w-4 text-fg-muted shrink-0" />
            <Command.Input
              autoFocus
              placeholder="Jump to project, studio, or command..."
              className="h-12 w-full bg-transparent text-sm text-fg placeholder:text-fg-muted focus:outline-none"
            />
            <kbd className="rounded border border-line-default bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-fg-muted">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[340px] overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-xs text-fg-muted">
              No matching projects or actions.
            </Command.Empty>

            <Command.Group
              heading="Navigation"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-muted"
            >
              <Command.Item
                onSelect={() => go("/dashboard")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-fg aria-selected:bg-accent-soft aria-selected:text-fg"
              >
                <LayoutDashboard className="h-4 w-4 text-fg-secondary" />
                Go to Dashboard
              </Command.Item>
              <Command.Item
                onSelect={() => go("/projects/new")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-fg aria-selected:bg-accent-soft aria-selected:text-fg"
              >
                <FolderPlus className="h-4 w-4 text-accent" />
                Create New Manga Project
              </Command.Item>
            </Command.Group>

            {projects.length > 0 && (
              <Command.Group
                heading="Projects"
                className="mt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-muted"
              >
                {projects.map((p) => (
                  <Command.Item
                    key={p.id}
                    value={`${p.title} ${p.genre} ${p.creationMode}`}
                    onSelect={() => go(`/projects/${p.id}`)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm text-fg aria-selected:bg-accent-soft"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <BookOpen className="h-4 w-4 text-fg-secondary shrink-0" />
                      <span className="truncate font-medium">{p.title}</span>
                      <span className="text-xs text-fg-muted truncate">
                        {p.genre}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-fg-muted">
                      {p.creationMode}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group
              heading="Preferences"
              className="mt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-muted"
            >
              <Command.Item
                onSelect={() => {
                  setTheme(resolvedTheme === "dark" ? "light" : "dark");
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-fg aria-selected:bg-accent-soft"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4 text-fg-secondary" />
                ) : (
                  <Moon className="h-4 w-4 text-fg-secondary" />
                )}
                Switch to {resolvedTheme === "dark" ? "Light" : "Dark"} Theme
              </Command.Item>
              {projects[0] && (
                <>
                  <Command.Item
                    onSelect={() => go(`/projects/${projects[0].id}/collaboration`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-fg aria-selected:bg-accent-soft"
                  >
                    <Users className="h-4 w-4 text-fg-secondary" />
                    Open Collaboration Studio ({projects[0].title})
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go(`/projects/${projects[0].id}/settings`)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-fg aria-selected:bg-accent-soft"
                  >
                    <Settings className="h-4 w-4 text-fg-secondary" />
                    Project Settings & AI Policy ({projects[0].title})
                  </Command.Item>
                </>
              )}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
