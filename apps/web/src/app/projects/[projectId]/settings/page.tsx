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
import { CreationModeCard } from "@/components/verse/creation-mode-card";
import { AiCapabilityMatrix } from "@/components/verse/ai-capability-matrix";
import { ConfirmDialog } from "@/components/verse/confirm-dialog";
import { AutosaveIndicator } from "@/components/verse/autosave-indicator";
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
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [pendingMode, setPendingMode] = React.useState<CreationMode | null>(null);
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving">("saved");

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
    setSaveStatus("saving");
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
    setTimeout(() => setSaveStatus("saved"), 250);
    toast.success("Project settings saved (local preview state)");
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 lg:px-8 space-y-8">
      <ConfirmDialog
        open={Boolean(pendingMode)}
        onOpenChange={(open) => !open && setPendingMode(null)}
        variant="primary"
        title={`Switch to ${pendingMode ? CREATION_MODE_META[pendingMode].label : ""}?`}
        description="Existing story, character, and visual content is never deleted when changing modes. Once the backend connects in Phase 2/4, this transition is recorded in audit_logs and cancels disallowed queued AI jobs."
        confirmLabel="Switch mode"
        onConfirm={() => {
          if (!pendingMode) return;
          setMode(pendingMode);
          setCaps({ ...DEFAULT_CAPABILITIES_BY_MODE[pendingMode] });
          setPendingMode(null);
          toast.info("Mode updated — click Save Changes to apply");
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${project.title}"?`}
        description="This permanently removes the project and its metadata from your workspace."
        confirmLabel="Delete project"
        requireMatchText={project.title}
        onConfirm={() => {
          deleteProject(project.id);
          toast.success(`Deleted "${project.title}"`);
          router.push("/dashboard");
        }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-fg-muted">
            Project Governance
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em]">
            Settings & AI Policy
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <AutosaveIndicator status={saveStatus} />
          <Button onClick={handleSave}>
            <Save className="h-3.5 w-3.5" />
            Save Changes
          </Button>
        </div>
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
          <div className="flex flex-wrap gap-2">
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-fg">Creation Mode</h2>
            <p className="text-xs text-fg-secondary mt-0.5">
              Existing content is preserved across mode transitions.
            </p>
          </div>
          <CreationModeBadge mode={mode} />
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {(["CREATOR", "LIMITED_AI", "AI_ASSISTANCE"] as CreationMode[]).map(
            (m) => (
              <CreationModeCard
                key={m}
                mode={m}
                compact
                selected={mode === m}
                onSelect={(next) => {
                  if (next !== mode) setPendingMode(next);
                }}
              />
            )
          )}
        </div>

        <AiCapabilityMatrix mode={mode} value={caps} onChange={setCaps} />
      </section>

      {/* Danger Zone */}
      <section className="rounded-[12px] border border-danger/30 bg-danger-soft/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 text-danger mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-danger">Danger Zone</h2>
            <p className="text-xs text-fg-secondary mt-0.5">
              Permanently delete <strong className="text-fg">{project.title}</strong> and its metadata.
            </p>
          </div>
        </div>
        <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
          <Trash2 className="h-3.5 w-3.5" />
          Delete Project
        </Button>
      </section>
    </div>
  );
}
