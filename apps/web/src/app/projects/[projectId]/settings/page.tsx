"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_CAPABILITIES_BY_MODE,
  type AiCapabilityMap,
  type CreationMode,
  type ReadingDirection,
} from "@verse/shared-types";
import { useVerseStore } from "@/stores/verse-store";
import {
  CREATION_MODE_META,
  CreationModeBadge,
} from "@/components/verse/creation-mode-badge";
import { AiCapabilityMatrix } from "@/components/verse/ai-capability-matrix";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export default function ProjectSettingsPage() {
  const router = useRouter();
  const { projectId } = useParams<{ projectId: string }>();
  const projects = useVerseStore((s) => s.projects);
  const updateProject = useVerseStore((s) => s.updateProject);
  const deleteProject = useVerseStore((s) => s.deleteProject);

  const project = projects.find((p) => p.id === projectId);

  const [title, setTitle] = React.useState(project?.title ?? "");
  const [description, setDescription] = React.useState(project?.description ?? "");
  const [genre, setGenre] = React.useState(project?.genre ?? "Original");
  const [readingDirection, setReadingDirection] =
    React.useState<ReadingDirection>(project?.readingDirection ?? "RTL");
  const [mode, setMode] = React.useState<CreationMode>(
    project?.creationMode ?? "LIMITED_AI"
  );
  const [caps, setCaps] = React.useState<AiCapabilityMap>(
    project?.aiCapabilities ?? DEFAULT_CAPABILITIES_BY_MODE.LIMITED_AI
  );
  const [confirmDelete, setConfirmDelete] = React.useState("");

  React.useEffect(() => {
    if (!project) return;
    setTitle(project.title);
    setDescription(project.description);
    setGenre(project.genre);
    setReadingDirection(project.readingDirection);
    setMode(project.creationMode);
    setCaps(project.aiCapabilities);
  }, [project]);

  if (!project) {
    return (
      <div className="p-10 text-sm text-fg-secondary">Project not found.</div>
    );
  }

  const handleSave = () => {
    updateProject(project.id, {
      title: title.trim() || project.title,
      description: description.trim(),
      genre: genre.trim() || project.genre,
      readingDirection,
      creationMode: mode,
      aiCapabilities:
        mode === "LIMITED_AI"
          ? caps
          : { ...DEFAULT_CAPABILITIES_BY_MODE[mode] },
    });
    toast.success("Project settings saved (preview state)");
  };

  const handleDelete = () => {
    if (confirmDelete.trim() !== project.title) {
      toast.error("Project title does not match.");
      return;
    }
    deleteProject(project.id);
    toast.success(`Deleted "${project.title}"`);
    router.push("/dashboard");
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-fg-muted">
            Project Governance
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em]">
            Settings & AI Policy
          </h1>
        </div>
        <Button onClick={handleSave}>
          <Save className="h-3.5 w-3.5" />
          Save Changes
        </Button>
      </div>

      {/* General Settings */}
      <section className="rounded-[12px] border border-line bg-surface p-6 space-y-4">
        <h2 className="text-sm font-semibold text-fg">General Metadata</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="s-title">Title</Label>
            <Input
              id="s-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-genre">Genre</Label>
            <Input
              id="s-genre"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-desc">Description</Label>
          <Textarea
            id="s-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Reading Direction</Label>
          <div className="flex gap-2">
            {(["RTL", "LTR"] as ReadingDirection[]).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setReadingDirection(dir)}
                className={cn(
                  "h-8 rounded-md border px-3 text-xs font-medium cursor-pointer",
                  readingDirection === dir
                    ? "border-accent bg-accent-soft text-fg"
                    : "border-line-default bg-surface text-fg-secondary"
                )}
              >
                {dir === "RTL" ? "Manga (Right-to-Left)" : "Comic (Left-to-Right)"}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Creation Mode & AI Capabilities */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-fg">Creation Mode</h2>
            <p className="text-xs text-fg-secondary mt-0.5">
              Existing content is never deleted when switching modes. In Phase 2,
              mode transitions are audited and cancel disallowed queued jobs.
            </p>
          </div>
          <CreationModeBadge mode={mode} />
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {(["CREATOR", "LIMITED_AI", "AI_ASSISTANCE"] as CreationMode[]).map(
            (m) => {
              const meta = CREATION_MODE_META[m];
              const Icon = meta.icon;
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    setCaps({ ...DEFAULT_CAPABILITIES_BY_MODE[m] });
                  }}
                  className={cn(
                    "rounded-[10px] border p-4 text-left transition-all cursor-pointer",
                    active
                      ? "border-accent bg-accent-soft/60"
                      : "border-line bg-surface hover:border-line-strong"
                  )}
                >
                  <Icon className="h-4 w-4 text-fg" />
                  <p className="mt-2.5 text-sm font-semibold text-fg">
                    {meta.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-fg-secondary">
                    {meta.tagline}
                  </p>
                </button>
              );
            }
          )}
        </div>

        <AiCapabilityMatrix mode={mode} value={caps} onChange={setCaps} />
      </section>

      {/* Danger Zone */}
      <section className="rounded-[12px] border border-danger/30 bg-danger-soft/30 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 text-danger mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-danger">Danger Zone</h2>
            <p className="text-xs text-fg-secondary mt-0.5">
              Type <strong className="text-fg">{project.title}</strong> to
              permanently remove this project from your workspace.
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 max-w-md">
          <Input
            value={confirmDelete}
            onChange={(e) => setConfirmDelete(e.target.value)}
            placeholder={project.title}
          />
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={confirmDelete.trim() !== project.title}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </section>
    </div>
  );
}
