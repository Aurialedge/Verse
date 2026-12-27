"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  BookOpen,
  Clock,
  Globe2,
  Plus,
  Save,
  ScrollText,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  LoreCategory,
  LoreEntryDto,
  StoryTimelineDto,
  WorldDto,
} from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import { AutosaveIndicator, type SaveStatus } from "@/components/verse/autosave-indicator";
import { ConfirmDialog } from "@/components/verse/confirm-dialog";
import { EmptyState } from "@/components/verse/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type TabId = "bible" | "lore" | "timelines";

const LORE_CATEGORIES: LoreCategory[] = [
  "HISTORY",
  "FACTION",
  "ARTIFACT",
  "RULE",
  "CULTURE",
  "MYTH",
];

function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Unexpected error communicating with the API.";
}

export default function WorldModulePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [tab, setTab] = React.useState<TabId>("bible");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [world, setWorld] = React.useState<WorldDto | null>(null);
  const [lore, setLore] = React.useState<LoreEntryDto[]>([]);
  const [timelines, setTimelines] = React.useState<StoryTimelineDto[]>([]);

  // World Bible form state
  const [name, setName] = React.useState("");
  const [settingSummary, setSettingSummary] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [historicalBackground, setHistoricalBackground] = React.useState("");
  const [rulesAndLaws, setRulesAndLaws] = React.useState("");
  const [powerSystems, setPowerSystems] = React.useState("");
  const [factions, setFactions] = React.useState<string[]>([]);
  const [newFaction, setNewFaction] = React.useState("");
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>("saved");

  // Lore state
  const [loreFilter, setLoreFilter] = React.useState<LoreCategory | "ALL">("ALL");
  const [loreDialogOpen, setLoreDialogOpen] = React.useState(false);
  const [loreTitle, setLoreTitle] = React.useState("");
  const [loreCategory, setLoreCategory] = React.useState<LoreCategory>("HISTORY");
  const [loreContent, setLoreContent] = React.useState("");
  const [loreTags, setLoreTags] = React.useState("");
  const [loreSaving, setLoreSaving] = React.useState(false);
  const [deleteLoreTarget, setDeleteLoreTarget] = React.useState<LoreEntryDto | null>(null);

  // Timeline state
  const [timelineDialogOpen, setTimelineDialogOpen] = React.useState(false);
  const [timelineName, setTimelineName] = React.useState("");
  const [timelineEra, setTimelineEra] = React.useState("");
  const [eventDialogFor, setEventDialogFor] = React.useState<StoryTimelineDto | null>(null);
  const [eventTitle, setEventTitle] = React.useState("");
  const [eventDate, setEventDate] = React.useState("");
  const [eventSummary, setEventSummary] = React.useState("");

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [w, l, t] = await Promise.all([
        verseApi.universe.getWorld(projectId),
        verseApi.universe.listLore(projectId),
        verseApi.universe.listTimelines(projectId),
      ]);
      setWorld(w);
      setName(w.name);
      setSettingSummary(w.settingSummary ?? "");
      setDescription(w.description ?? "");
      setHistoricalBackground(w.historicalBackground ?? "");
      setRulesAndLaws(w.rulesAndLaws ?? "");
      setPowerSystems(w.powerSystems ?? "");
      setFactions(Array.isArray(w.factionsMeta) ? w.factionsMeta : []);
      setLore(l);
      setTimelines(t);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveWorld = async () => {
    if (!world) return;
    setSaveStatus("saving");
    try {
      const updated = await verseApi.universe.updateWorld(projectId, {
        name: name.trim() || world.name,
        settingSummary,
        description,
        historicalBackground,
        rulesAndLaws,
        powerSystems,
        factionsMeta: factions,
        expectedVersion: world.version,
      });
      setWorld(updated);
      setSaveStatus("saved");
      toast.success("World bible saved");
    } catch (err) {
      setSaveStatus("error");
      if (err instanceof ApiClientError && err.code === "VERSION_CONFLICT") {
        toast.error("Conflict: another collaborator updated the world bible. Reload to sync.");
      } else {
        toast.error(errorMessage(err));
      }
    }
  };

  const handleAddFaction = () => {
    const trimmed = newFaction.trim();
    if (!trimmed || factions.includes(trimmed)) return;
    setFactions((prev) => [...prev, trimmed]);
    setNewFaction("");
  };

  const handleCreateLore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loreTitle.trim()) return;
    setLoreSaving(true);
    try {
      const tags = loreTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const created = await verseApi.universe.createLore(projectId, {
        title: loreTitle.trim(),
        category: loreCategory,
        content: loreContent,
        tags,
      });
      setLore((prev) => [created, ...prev]);
      setLoreTitle("");
      setLoreContent("");
      setLoreTags("");
      setLoreDialogOpen(false);
      toast.success("Lore entry recorded");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoreSaving(false);
    }
  };

  const handleDeleteLore = async () => {
    if (!deleteLoreTarget) return;
    try {
      await verseApi.universe.deleteLore(projectId, deleteLoreTarget.id);
      setLore((prev) => prev.filter((item) => item.id !== deleteLoreTarget.id));
      toast.success(`Removed "${deleteLoreTarget.title}"`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleteLoreTarget(null);
    }
  };

  const handleCreateTimeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timelineName.trim()) return;
    try {
      const created = await verseApi.universe.createTimeline(projectId, {
        name: timelineName.trim(),
        eraLabel: timelineEra.trim(),
      });
      setTimelines((prev) => [...prev, created]);
      setTimelineName("");
      setTimelineEra("");
      setTimelineDialogOpen(false);
      toast.success("Timeline created");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventDialogFor || !eventTitle.trim()) return;
    try {
      const ev = await verseApi.universe.addTimelineEvent(projectId, eventDialogFor.id, {
        title: eventTitle.trim(),
        dateLabel: eventDate.trim(),
        summary: eventSummary.trim(),
      });
      setTimelines((prev) =>
        prev.map((tl) =>
          tl.id === eventDialogFor.id ? { ...tl, events: [...tl.events, ev] } : tl
        )
      );
      setEventTitle("");
      setEventDate("");
      setEventSummary("");
      setEventDialogFor(null);
      toast.success("Event added to chronology");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const visibleLore =
    loreFilter === "ALL" ? lore : lore.filter((entry) => entry.category === loreFilter);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 lg:px-8 space-y-6">
      <ConfirmDialog
        open={Boolean(deleteLoreTarget)}
        onOpenChange={(open) => !open && setDeleteLoreTarget(null)}
        title={`Delete lore entry "${deleteLoreTarget?.title ?? ""}"?`}
        description="This entry is soft-deleted from the universe index and no longer appears in the world bible."
        confirmLabel="Delete entry"
        onConfirm={handleDeleteLore}
      />

      {/* Create Lore Dialog */}
      <Dialog open={loreDialogOpen} onOpenChange={setLoreDialogOpen}>
        <DialogContent className="max-w-lg rounded-[4px]">
          <DialogHeader>
            <DialogTitle>Record Lore Entry</DialogTitle>
            <DialogDescription>
              Document historical fragments, artifacts, cultural laws, or faction records.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateLore} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="lore-title">Title</Label>
                <Input
                  id="lore-title"
                  value={loreTitle}
                  onChange={(e) => setLoreTitle(e.target.value)}
                  placeholder="The Night of Shattered Bells"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lore-cat">Category</Label>
                <select
                  id="lore-cat"
                  value={loreCategory}
                  onChange={(e) => setLoreCategory(e.target.value as LoreCategory)}
                  className="h-9 w-full rounded-[3px] border border-line-default bg-surface px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
                >
                  {LORE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lore-content">Canon Notes</Label>
              <Textarea
                id="lore-content"
                rows={5}
                value={loreContent}
                onChange={(e) => setLoreContent(e.target.value)}
                placeholder="Write the authoritative canon record…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lore-tags">Tags (comma-separated)</Label>
              <Input
                id="lore-tags"
                value={loreTags}
                onChange={(e) => setLoreTags(e.target.value)}
                placeholder="imperial-era, forbidden, arc-1"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setLoreDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={loreSaving}>
                {loreSaving ? "Recording…" : "Add Entry"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Timeline Dialog */}
      <Dialog open={timelineDialogOpen} onOpenChange={setTimelineDialogOpen}>
        <DialogContent className="rounded-[4px]">
          <DialogHeader>
            <DialogTitle>New Timeline</DialogTitle>
            <DialogDescription>Organize canon chronology by era, conflict, or volume.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTimeline} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tl-name">Timeline Name</Label>
              <Input
                id="tl-name"
                value={timelineName}
                onChange={(e) => setTimelineName(e.target.value)}
                placeholder="Main Era Chronology"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tl-era">Era Label</Label>
              <Input
                id="tl-era"
                value={timelineEra}
                onChange={(e) => setTimelineEra(e.target.value)}
                placeholder="Year 001 — Year 148"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setTimelineDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">Create Timeline</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Event Dialog */}
      <Dialog open={Boolean(eventDialogFor)} onOpenChange={(o) => !o && setEventDialogFor(null)}>
        <DialogContent className="rounded-[4px]">
          <DialogHeader>
            <DialogTitle>Add Chronology Event</DialogTitle>
            <DialogDescription>Appends an event to {eventDialogFor?.name}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddEvent} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="ev-title">Event Title</Label>
                <Input
                  id="ev-title"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Signing of the Ash Accord"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-date">Date / Year</Label>
                <Input
                  id="ev-date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="Year 42"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-summary">Summary</Label>
              <Textarea
                id="ev-summary"
                rows={3}
                value={eventSummary}
                onChange={(e) => setEventSummary(e.target.value)}
                placeholder="What shifted in the universe?"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setEventDialogFor(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">Append Event</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            世界設定 · Universe Codex
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.025em]">
            World Building
          </h1>
          <p className="mt-1 text-xs text-fg-secondary max-w-xl">
            Structured world bible, canon lore index, and eras — persisted to PostgreSQL with optimistic concurrency control.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {tab === "bible" && world && (
            <>
              <AutosaveIndicator status={saveStatus} />
              <span className="font-mono text-[10px] text-fg-muted border border-line px-2 py-1 rounded-[3px]">
                v{world.version}
              </span>
              <Button size="sm" onClick={handleSaveWorld} disabled={saveStatus === "saving"}>
                <Save className="h-3.5 w-3.5" />
                Save Bible
              </Button>
            </>
          )}
          {tab === "lore" && (
            <Button size="sm" onClick={() => setLoreDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Lore Entry
            </Button>
          )}
          {tab === "timelines" && (
            <Button size="sm" onClick={() => setTimelineDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Timeline
            </Button>
          )}
        </div>
      </header>

      {/* Section Tabs */}
      <nav className="flex items-center gap-1 border-b border-line" aria-label="World Building sections">
        {([
          { id: "bible", label: "World Bible", icon: Globe2 },
          { id: "lore", label: `Lore Index (${lore.length})`, icon: ScrollText },
          { id: "timelines", label: `Timelines (${timelines.length})`, icon: Clock },
        ] as const).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-accent text-fg"
                  : "border-transparent text-fg-secondary hover:text-fg"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {error && <ApiErrorBanner message={error} onRetry={loadAll} />}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-[4px] border border-line bg-surface/60" />
          ))}
        </div>
      ) : tab === "bible" && world ? (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <section className="rounded-[4px] border border-line bg-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-display text-lg font-semibold">Core Premise & Setting</h2>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
                  Sheet 01
                </span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-name">Universe Name</Label>
                <Input id="w-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-summary">Setting Summary</Label>
                <Input
                  id="w-summary"
                  value={settingSummary}
                  onChange={(e) => setSettingSummary(e.target.value)}
                  placeholder="Rain-soaked coastal archipelago powered by tidal resonance…"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-desc">World Overview</Label>
                <Textarea
                  id="w-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the tone, visual motifs, and defining contradictions of this universe."
                />
              </div>
            </section>

            <section className="rounded-[4px] border border-line bg-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-display text-lg font-semibold">Historical Background</h2>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
                  Sheet 02
                </span>
              </div>
              <Textarea
                rows={5}
                value={historicalBackground}
                onChange={(e) => setHistoricalBackground(e.target.value)}
                placeholder="Founding myths, decisive wars, technological shifts, and eras preceding Chapter 1…"
              />
            </section>
          </div>

          <div className="space-y-5">
            <section className="rounded-[4px] border border-line bg-surface p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-line pb-3">
                <BookOpen className="h-4 w-4 text-accent" />
                <h2 className="font-display text-base font-semibold">Rules & Laws</h2>
              </div>
              <Textarea
                rows={4}
                value={rulesAndLaws}
                onChange={(e) => setRulesAndLaws(e.target.value)}
                placeholder="Physical constraints, taboos, or immutable narrative rules…"
              />
            </section>

            <section className="rounded-[4px] border border-line bg-surface p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-line pb-3">
                <Sparkles className="h-4 w-4 text-accent" />
                <h2 className="font-display text-base font-semibold">Power System</h2>
              </div>
              <Textarea
                rows={4}
                value={powerSystems}
                onChange={(e) => setPowerSystems(e.target.value)}
                placeholder="Magic, technology, costs, limits, and visual signifiers…"
              />
            </section>

            <section className="rounded-[4px] border border-line bg-surface p-6 space-y-3">
              <h2 className="font-display text-base font-semibold border-b border-line pb-3">
                Factions & Organizations
              </h2>
              <div className="flex gap-2">
                <Input
                  value={newFaction}
                  onChange={(e) => setNewFaction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddFaction();
                    }
                  }}
                  placeholder="Add faction name…"
                />
                <Button type="button" variant="secondary" size="sm" onClick={handleAddFaction}>
                  Add
                </Button>
              </div>
              {factions.length === 0 ? (
                <p className="text-xs text-fg-muted italic">No factions registered yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {factions.map((f) => (
                    <span
                      key={f}
                      className="inline-flex items-center gap-1.5 rounded-[3px] border border-line-default bg-elevated px-2.5 py-1 text-xs text-fg"
                    >
                      {f}
                      <button
                        type="button"
                        aria-label={`Remove ${f}`}
                        onClick={() => setFactions((prev) => prev.filter((x) => x !== f))}
                        className="text-fg-muted hover:text-danger cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : tab === "lore" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", ...LORE_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setLoreFilter(cat)}
                className={cn(
                  "rounded-[3px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors cursor-pointer",
                  loreFilter === cat
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-surface text-fg-secondary hover:text-fg"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {visibleLore.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title="No lore entries in this category"
              description="Record myths, artifacts, treaties, or hidden rules to build continuity across chapters."
              action={
                <Button size="sm" onClick={() => setLoreDialogOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Record First Entry
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visibleLore.map((entry) => (
                <article
                  key={entry.id}
                  className="group rounded-[4px] border border-line bg-surface p-5 flex flex-col justify-between gap-4 hover:border-line-strong transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-accent">
                        {entry.category}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete ${entry.title}`}
                        onClick={() => setDeleteLoreTarget(entry)}
                        className="opacity-60 group-hover:opacity-100 text-fg-muted hover:text-danger transition-opacity cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-semibold text-fg">
                      {entry.title}
                    </h3>
                    <p className="mt-2 text-xs text-fg-secondary leading-relaxed whitespace-pre-line">
                      {entry.content || "No canon notes recorded yet."}
                    </p>
                  </div>
                  {entry.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">
                      {entry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="font-mono text-[10px] text-fg-muted bg-elevated px-2 py-0.5 rounded-[2px] border border-line"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {timelines.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No timelines yet"
              description="Map major historical milestones and chapter events along ordered chronologies."
              action={
                <Button size="sm" onClick={() => setTimelineDialogOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Create First Timeline
                </Button>
              }
            />
          ) : (
            timelines.map((tl) => (
              <section key={tl.id} className="rounded-[4px] border border-line bg-surface p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <h2 className="font-display text-xl font-semibold">{tl.name}</h2>
                    {tl.eraLabel && (
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted mt-0.5">
                        {tl.eraLabel}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => setEventDialogFor(tl)}
                  >
                    <Plus className="h-3 w-3" />
                    Add Event
                  </Button>
                </div>

                {tl.events.length === 0 ? (
                  <p className="py-6 text-xs text-fg-muted italic">
                    No events pinned to this chronology yet.
                  </p>
                ) : (
                  <ol className="mt-5 relative border-l border-line-strong ml-3 space-y-5">
                    {tl.events.map((ev) => (
                      <li key={ev.id} className="pl-6 relative">
                        <span
                          aria-hidden
                          className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-accent bg-surface"
                        />
                        <div className="flex flex-wrap items-baseline gap-2">
                          {ev.dateLabel && (
                            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-accent">
                              {ev.dateLabel}
                            </span>
                          )}
                          <h3 className="font-display text-base font-semibold text-fg">
                            {ev.title}
                          </h3>
                        </div>
                        {ev.summary && (
                          <p className="mt-1 text-xs text-fg-secondary leading-relaxed">
                            {ev.summary}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
