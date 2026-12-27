"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  LayoutGrid,
  MessageCircle,
  Plus,
  Redo2,
  Save,
  SquarePlus,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AssetDto,
  BubbleStyle,
  CharacterDto,
  MangaPageDto,
  MangaPanelDto,
  PageLayoutTemplate,
  TailDirection,
} from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import { AutosaveIndicator, type SaveStatus } from "@/components/verse/autosave-indicator";
import { ConfirmDialog } from "@/components/verse/confirm-dialog";
import { EmptyState } from "@/components/verse/empty-state";
import type {
  MangaCanvasHandle,
  SelectedCanvasItem,
} from "@/features/composer/manga-canvas";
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

const MangaCanvas = dynamic(
  () => import("@/features/composer/manga-canvas").then((m) => m.MangaCanvas),
  { ssr: false }
);

const LAYOUT_OPTIONS: Array<{ key: PageLayoutTemplate; label: string }> = [
  { key: "4-panel-classic", label: "4-Panel Classic" },
  { key: "yonkoma", label: "Yonkoma (Vertical 4)" },
  { key: "action-splash", label: "Action Splash" },
  { key: "dialogue-spread", label: "Dialogue Spread" },
  { key: "blank", label: "Blank Sheet" },
];

const BUBBLE_STYLES: BubbleStyle[] = [
  "SPEECH",
  "THOUGHT",
  "SHOUT",
  "WHISPER",
  "NARRATION",
];

const TAILS: TailDirection[] = ["BOTTOM", "LEFT", "RIGHT", "NONE"];

interface CompositionSnapshot {
  panels: MangaPanelDto[];
  bubbles: import("@verse/shared-types").SpeechBubbleDto[];
}

function makePresetPanels(pageId: string, template: PageLayoutTemplate): MangaPanelDto[] {
  const base = {
    pageId,
    assetId: null,
    imageUrl: null,
    rotation: 0,
    borderWidth: 3,
    borderColor: "#0E0D0C",
    bgColor: "#EAE2D3",
    cropX: 0,
    cropY: 0,
    cropScale: 1,
  };
  const specs: Array<{ label: string; x: number; y: number; width: number; height: number }> =
    template === "yonkoma"
      ? [0, 1, 2, 3].map((i) => ({
          label: `Panel ${i + 1}`,
          x: 110,
          y: 44 + i * 268,
          width: 580,
          height: 244,
        }))
      : template === "action-splash"
        ? [
            { label: "Splash", x: 44, y: 44, width: 712, height: 680 },
            { label: "Beat L", x: 44, y: 748, width: 344, height: 340 },
            { label: "Beat R", x: 412, y: 748, width: 344, height: 340 },
          ]
        : template === "dialogue-spread"
          ? [
              { label: "Establishing", x: 44, y: 44, width: 712, height: 300 },
              { label: "Beat A", x: 44, y: 368, width: 224, height: 360 },
              { label: "Beat B", x: 288, y: 368, width: 224, height: 360 },
              { label: "Beat C", x: 532, y: 368, width: 224, height: 360 },
              { label: "Closing", x: 44, y: 752, width: 712, height: 336 },
            ]
          : template === "blank"
            ? []
            : [
                { label: "Establishing", x: 44, y: 44, width: 712, height: 340 },
                { label: "Action", x: 44, y: 408, width: 344, height: 320 },
                { label: "Counter", x: 412, y: 408, width: 344, height: 320 },
                { label: "Closing", x: 44, y: 752, width: 712, height: 336 },
              ];

  return specs.map((s, idx) => ({
    ...base,
    id: `local-panel-${Date.now()}-${idx}`,
    sortOrder: idx,
    ...s,
  }));
}

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Request failed.";
}

export default function MangaPagesModulePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const canvasRef = React.useRef<MangaCanvasHandle>(null);

  const [pages, setPages] = React.useState<MangaPageDto[]>([]);
  const [assets, setAssets] = React.useState<AssetDto[]>([]);
  const [characters, setCharacters] = React.useState<CharacterDto[]>([]);
  const [activePageId, setActivePageId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isScratch, setIsScratch] = React.useState(false);

  // Canvas editing state
  const [panels, setPanels] = React.useState<MangaPanelDto[]>([]);
  const [bubbles, setBubbles] = React.useState<import("@verse/shared-types").SpeechBubbleDto[]>([]);
  const [selected, setSelected] = React.useState<SelectedCanvasItem | null>(null);
  const [zoom, setZoom] = React.useState(0.65);
  const [previewMode, setPreviewMode] = React.useState(false);
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>("saved");

  // Undo / Redo history
  const [history, setHistory] = React.useState<CompositionSnapshot[]>([]);
  const [historyIdx, setHistoryIdx] = React.useState(-1);

  // Modals
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newLayout, setNewLayout] = React.useState<PageLayoutTemplate>("4-panel-classic");
  const [deleteTarget, setDeleteTarget] = React.useState<MangaPageDto | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) ?? null;

  const resetHistory = React.useCallback((next: CompositionSnapshot) => {
    setHistory([next]);
    setHistoryIdx(0);
  }, []);

  const pushHistory = React.useCallback(
    (snap: CompositionSnapshot) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [...sliced, snap].slice(-40);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pgList, asList, chList] = await Promise.all([
        verseApi.pages.list(projectId),
        verseApi.assets.list(projectId).catch(() => []),
        verseApi.characters.list(projectId).catch(() => []),
      ]);
      setPages(pgList);
      setAssets(asList);
      setCharacters(chList);
      setIsScratch(false);
      if (pgList.length > 0) {
        const chosen = pgList.find((p) => p.id === activePageId) ?? pgList[0];
        setActivePageId(chosen.id);
        setPanels(chosen.panels);
        setBubbles(chosen.speechBubbles);
        resetHistory({ panels: chosen.panels, bubbles: chosen.speechBubbles });
      }
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [projectId, activePageId, resetHistory]);

  React.useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const selectPage = (pg: MangaPageDto) => {
    setActivePageId(pg.id);
    setPanels(pg.panels);
    setBubbles(pg.speechBubbles);
    setSelected(null);
    setSaveStatus("saved");
    resetHistory({ panels: pg.panels, bubbles: pg.speechBubbles });
  };

  const handleOpenScratch = () => {
    const scratch: MangaPageDto = {
      id: "scratch-page-1",
      projectId,
      chapterId: null,
      pageNumber: 1,
      title: "Local Scratch Page (Unsaved)",
      layoutTemplate: "4-panel-classic",
      canvasWidth: 800,
      canvasHeight: 1132,
      backgroundColor: "#FAF6EE",
      readingDirection: "RTL",
      version: 1,
      panels: makePresetPanels("scratch-page-1", "4-panel-classic"),
      speechBubbles: [
        {
          id: "scratch-bubble-1",
          pageId: "scratch-page-1",
          panelId: null,
          characterId: null,
          style: "SPEECH",
          speakerLabel: "Protagonist",
          text: "Rain always hits\nthis overpass first.",
          x: 470,
          y: 78,
          width: 220,
          height: 110,
          tailDirection: "LEFT",
          fontSize: 15,
          sortOrder: 0,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    setPages([scratch]);
    setIsScratch(true);
    setError(null);
    selectPage(scratch);
  };

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await verseApi.pages.create(projectId, {
        title: newTitle.trim() || undefined,
        layoutTemplate: newLayout,
      });
      setPages((prev) => [...prev, created]);
      selectPage(created);
      setNewTitle("");
      setCreateOpen(false);
      toast.success(`Created "${created.title}"`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleSave = React.useCallback(async () => {
    if (!activePage) return;
    if (isScratch) {
      toast.info("Local scratch page — start the backend API to persist pages to PostgreSQL.");
      return;
    }
    setSaveStatus("saving");
    try {
      const saved = await verseApi.pages.saveComposition(projectId, activePage.id, {
        title: activePage.title,
        layoutTemplate: activePage.layoutTemplate,
        backgroundColor: activePage.backgroundColor,
        readingDirection: activePage.readingDirection,
        expectedVersion: activePage.version,
        panels: panels.map((p, idx) => ({
          id: p.id,
          assetId: p.assetId,
          sortOrder: idx,
          label: p.label,
          x: p.x,
          y: p.y,
          width: p.width,
          height: p.height,
          rotation: p.rotation,
          borderWidth: p.borderWidth,
          borderColor: p.borderColor,
          bgColor: p.bgColor,
          cropX: p.cropX,
          cropY: p.cropY,
          cropScale: p.cropScale,
        })),
        speechBubbles: bubbles.map((b, idx) => ({
          id: b.id,
          panelId: b.panelId,
          characterId: b.characterId,
          style: b.style,
          speakerLabel: b.speakerLabel,
          text: b.text,
          x: b.x,
          y: b.y,
          width: b.width,
          height: b.height,
          tailDirection: b.tailDirection,
          fontSize: b.fontSize,
          sortOrder: idx,
        })),
      });
      setPages((prev) => prev.map((pg) => (pg.id === saved.id ? saved : pg)));
      setPanels(saved.panels);
      setBubbles(saved.speechBubbles);
      setSaveStatus("saved");
      toast.success(`Saved page v${saved.version}`);
    } catch (err) {
      setSaveStatus("error");
      toast.error(errMsg(err));
    }
  }, [activePage, bubbles, isScratch, panels, projectId]);

  const handleDeletePage = async () => {
    if (!deleteTarget) return;
    if (isScratch) {
      setPages([]);
      setActivePageId(null);
      setDeleteTarget(null);
      return;
    }
    try {
      await verseApi.pages.remove(projectId, deleteTarget.id);
      const next = pages.filter((p) => p.id !== deleteTarget.id);
      setPages(next);
      if (activePageId === deleteTarget.id) {
        if (next[0]) selectPage(next[0]);
        else {
          setActivePageId(null);
          setPanels([]);
          setBubbles([]);
        }
      }
      toast.success(`Deleted "${deleteTarget.title}"`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleUndo = React.useCallback(() => {
    if (historyIdx <= 0) return;
    const prevIdx = historyIdx - 1;
    const snap = history[prevIdx];
    setHistoryIdx(prevIdx);
    setPanels(snap.panels);
    setBubbles(snap.bubbles);
  }, [history, historyIdx]);

  const handleRedo = React.useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    const snap = history[nextIdx];
    setHistoryIdx(nextIdx);
    setPanels(snap.panels);
    setBubbles(snap.bubbles);
  }, [history, historyIdx]);

  const handleAddPanel = () => {
    if (!activePage) return;
    const next: MangaPanelDto = {
      id: `panel-${Date.now()}`,
      pageId: activePage.id,
      assetId: null,
      imageUrl: null,
      sortOrder: panels.length,
      label: `Panel ${panels.length + 1}`,
      x: 100,
      y: 120,
      width: 320,
      height: 260,
      rotation: 0,
      borderWidth: 3,
      borderColor: "#0E0D0C",
      bgColor: "#EAE2D3",
      cropX: 0,
      cropY: 0,
      cropScale: 1,
    };
    const updated = [...panels, next];
    setPanels(updated);
    setSelected({ kind: "panel", id: next.id });
    pushHistory({ panels: updated, bubbles });
  };

  const handleAddBubble = (style: BubbleStyle = "SPEECH") => {
    if (!activePage) return;
    const next = {
      id: `bubble-${Date.now()}`,
      pageId: activePage.id,
      panelId: null,
      characterId: null,
      style,
      speakerLabel: "",
      text: "Enter dialogue…",
      x: 280,
      y: 220,
      width: 210,
      height: 104,
      tailDirection: "BOTTOM" as TailDirection,
      fontSize: 15,
      sortOrder: bubbles.length,
    };
    const updated = [...bubbles, next];
    setBubbles(updated);
    setSelected({ kind: "bubble", id: next.id });
    pushHistory({ panels, bubbles: updated });
  };

  const handleDeleteSelected = React.useCallback(() => {
    if (!selected) return;
    if (selected.kind === "panel") {
      const updated = panels.filter((p) => p.id !== selected.id);
      setPanels(updated);
      pushHistory({ panels: updated, bubbles });
    } else {
      const updated = bubbles.filter((b) => b.id !== selected.id);
      setBubbles(updated);
      pushHistory({ panels, bubbles: updated });
    }
    setSelected(null);
  }, [bubbles, panels, pushHistory, selected]);

  const reorderSelectedPanel = (dir: -1 | 1) => {
    if (selected?.kind !== "panel") return;
    const idx = panels.findIndex((p) => p.id === selected.id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= panels.length) return;
    const copy = [...panels];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setPanels(copy);
    pushHistory({ panels: copy, bubbles });
  };

  const handleExportPng = () => {
    setSelected(null);
    setPreviewMode(true);
    setTimeout(() => {
      const dataUrl = canvasRef.current?.exportPng();
      setPreviewMode(false);
      if (!dataUrl) {
        toast.error("Unable to export canvas.");
        return;
      }
      const link = document.createElement("a");
      link.download = `${(activePage?.title || "manga-page").replace(/\s+/g, "-").toLowerCase()}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Exported 2× resolution PNG");
    }, 80);
  };

  const handleExportJson = () => {
    if (!activePage) return;
    const payload = {
      ...activePage,
      panels,
      speechBubbles: bubbles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `${activePage.title.replace(/\s+/g, "-").toLowerCase() || "page"}.verse.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Exported structured composition JSON");
  };

  // Keyboard shortcuts: Ctrl/Cmd+S, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Delete
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
        return;
      }
      if (inInput) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        handleDeleteSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDeleteSelected, handleRedo, handleSave, handleUndo]);

  const selectedPanel =
    selected?.kind === "panel" ? panels.find((p) => p.id === selected.id) ?? null : null;
  const selectedBubble =
    selected?.kind === "bubble" ? bubbles.find((b) => b.id === selected.id) ?? null : null;

  return (
    <div className="flex flex-col min-h-[calc(100vh-3.5rem)]">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.title ?? ""}"?`}
        description="Removes the manga page composition (soft delete)."
        confirmLabel="Delete page"
        onConfirm={handleDeletePage}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="rounded-[4px]">
          <DialogHeader>
            <DialogTitle>New Manga Page</DialogTitle>
            <DialogDescription>
              Pick a B4/B5 print layout template. Panels and vector speech bubbles remain completely editable.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePage} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label>Page Title</Label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ch. 1 — Opening Spread"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Layout Template</Label>
              <div className="grid grid-cols-2 gap-2">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setNewLayout(opt.key)}
                    className={cn(
                      "rounded-[3px] border px-3 py-2 text-left text-xs cursor-pointer",
                      newLayout === opt.key
                        ? "border-accent bg-accent-soft text-accent font-medium"
                        : "border-line bg-elevated text-fg-secondary hover:text-fg"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">Create Page</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Top Composer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent mr-1">
            原稿 · Composer
          </span>
          {activePage && (
            <>
              <Button variant="secondary" size="xs" onClick={handleAddPanel}>
                <SquarePlus className="h-3.5 w-3.5" />
                Panel
              </Button>
              <Button variant="secondary" size="xs" onClick={() => handleAddBubble("SPEECH")}>
                <MessageCircle className="h-3.5 w-3.5" />
                Bubble
              </Button>
              <span className="h-4 w-px bg-line-default mx-0.5" />
              <Button variant="ghost" size="icon-sm" title="Undo (⌘Z)" disabled={historyIdx <= 0} onClick={handleUndo}>
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon-sm" title="Redo (⌘⇧Z)" disabled={historyIdx >= history.length - 1} onClick={handleRedo}>
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
              <span className="h-4 w-px bg-line-default mx-0.5" />
              <Button variant="ghost" size="icon-sm" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}>
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="font-mono text-[10px] text-fg-muted w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <Button variant="ghost" size="icon-sm" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}>
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePage && (
            <>
              <Button
                variant={previewMode ? "secondary" : "ghost"}
                size="xs"
                onClick={() => {
                  setPreviewMode((m) => !m);
                  setSelected(null);
                }}
              >
                {previewMode ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {previewMode ? "Exit Preview" : "Preview"}
              </Button>
              <Button variant="outline" size="xs" onClick={handleExportJson}>
                JSON
              </Button>
              <Button variant="secondary" size="xs" onClick={handleExportPng}>
                <Download className="h-3 w-3" />
                Export PNG
              </Button>
              {isScratch ? (
                <span className="font-mono text-[10px] text-limited border border-limited/40 bg-limited/10 px-2 py-0.5 rounded-[2px]">
                  Local scratch (unsaved)
                </span>
              ) : (
                <AutosaveIndicator status={saveStatus} />
              )}
              <Button size="xs" onClick={() => void handleSave()}>
                <Save className="h-3 w-3" />
                Save
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 flex flex-col gap-2">
          <ApiErrorBanner message={error} onRetry={loadAll} />
          <div>
            <Button variant="secondary" size="xs" onClick={handleOpenScratch}>
              Open Local Scratch Sheet to Try React Konva
            </Button>
          </div>
        </div>
      )}

      {/* 3-Pane Composer Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[200px_1fr_290px]">
        {/* Left Pages Rail */}
        <aside className="border-b lg:border-b-0 lg:border-r border-line bg-surface/60 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
              Pages ({pages.length})
            </span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => (isScratch ? handleOpenScratch() : setCreateOpen(true))}
            >
              <Plus className="h-3 w-3" />
              New
            </Button>
          </div>
          {loading ? (
            <div className="h-24 animate-pulse rounded-[3px] bg-subtle" />
          ) : pages.length === 0 ? (
            <div className="text-xs text-fg-muted space-y-2 py-2">
              <p>No pages yet.</p>
              <Button size="xs" onClick={() => setCreateOpen(true)} className="w-full">
                <Plus className="h-3 w-3" />
                New Page
              </Button>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {pages.map((pg) => (
                <li
                  key={pg.id}
                  className={cn(
                    "group flex items-center justify-between gap-1 rounded-[3px] border px-2.5 py-2",
                    pg.id === activePageId
                      ? "border-accent/40 bg-accent-soft text-accent"
                      : "border-line bg-surface text-fg-secondary hover:text-fg"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selectPage(pg)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="font-mono text-[9px] uppercase opacity-75">
                      P.{String(pg.pageNumber).padStart(2, "0")} · v{pg.version}
                    </p>
                    <p className="text-xs font-medium truncate">{pg.title}</p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${pg.title}`}
                    onClick={() => setDeleteTarget(pg)}
                    className="opacity-50 group-hover:opacity-100 text-fg-muted hover:text-danger cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Center Drafting Table Canvas */}
        <main className="overflow-auto bg-canvas/90 p-6 flex items-start justify-center min-h-[540px]">
          {!activePage ? (
            <EmptyState
              icon={LayoutGrid}
              title="Open or create a manga page"
              description="Compose panels from templates, crop uploaded or approved Visual Studio artwork inside frames, and layer crisp vector speech bubbles."
              action={
                <div className="flex flex-wrap gap-2 justify-center">
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    Create Page
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleOpenScratch}>
                    Try Local Scratch Sheet
                  </Button>
                </div>
              }
            />
          ) : (
            <MangaCanvas
              ref={canvasRef}
              width={activePage.canvasWidth}
              height={activePage.canvasHeight}
              backgroundColor={activePage.backgroundColor}
              zoom={zoom}
              previewMode={previewMode}
              panels={panels}
              bubbles={bubbles}
              selected={selected}
              onSelect={setSelected}
              onUpdatePanel={(id, patch) => {
                setPanels((prev) =>
                  prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
                );
              }}
              onUpdateBubble={(id, patch) => {
                setBubbles((prev) =>
                  prev.map((b) => (b.id === id ? { ...b, ...patch } : b))
                );
              }}
              onCommitHistory={() => pushHistory({ panels, bubbles })}
            />
          )}
        </main>

        {/* Right Contextual Inspector */}
        <aside className="border-t lg:border-t-0 lg:border-l border-line bg-surface/60 p-4 space-y-5 overflow-y-auto">
          <div className="border-b border-line pb-2">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted">
              {selectedPanel
                ? "Panel Inspector"
                : selectedBubble
                  ? "Speech Bubble Inspector"
                  : "Page Inspector"}
            </h2>
          </div>

          {selectedPanel ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <Label>Panel Label</Label>
                <Input
                  value={selectedPanel.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPanels((prev) =>
                      prev.map((p) => (p.id === selectedPanel.id ? { ...p, label: val } : p))
                    );
                  }}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label>Artwork Asset</Label>
                <select
                  value={selectedPanel.assetId ?? ""}
                  onChange={(e) => {
                    const assetId = e.target.value || null;
                    const found = assets.find((a) => a.id === assetId);
                    const updated = panels.map((p) =>
                      p.id === selectedPanel.id
                        ? { ...p, assetId, imageUrl: found?.downloadUrl ?? null }
                        : p
                    );
                    setPanels(updated);
                    pushHistory({ panels: updated, bubbles });
                  }}
                  className="h-8 w-full rounded-[3px] border border-line-default bg-elevated px-2 text-xs text-fg"
                >
                  <option value="">Empty panel</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.filename} ({a.assetKind})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 border-t border-line pt-3">
                <Label>Lossless Image Crop</Label>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between font-mono text-[10px] text-fg-muted">
                    <span>Zoom</span>
                    <span>{selectedPanel.cropScale.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.05}
                    value={selectedPanel.cropScale}
                    onChange={(e) =>
                      setPanels((prev) =>
                        prev.map((p) =>
                          p.id === selectedPanel.id
                            ? { ...p, cropScale: Number(e.target.value) }
                            : p
                        )
                      )
                    }
                    className="w-full accent-accent"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-fg-muted">
                    <span>Pan X</span>
                    <span>{selectedPanel.cropX}px</span>
                  </div>
                  <input
                    type="range"
                    min={-250}
                    max={250}
                    value={selectedPanel.cropX}
                    onChange={(e) =>
                      setPanels((prev) =>
                        prev.map((p) =>
                          p.id === selectedPanel.id
                            ? { ...p, cropX: Number(e.target.value) }
                            : p
                        )
                      )
                    }
                    className="w-full accent-accent"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-fg-muted">
                    <span>Pan Y</span>
                    <span>{selectedPanel.cropY}px</span>
                  </div>
                  <input
                    type="range"
                    min={-250}
                    max={250}
                    value={selectedPanel.cropY}
                    onChange={(e) =>
                      setPanels((prev) =>
                        prev.map((p) =>
                          p.id === selectedPanel.id
                            ? { ...p, cropY: Number(e.target.value) }
                            : p
                        )
                      )
                    }
                    className="w-full accent-accent"
                  />
                </div>
              </div>

              <div className="flex gap-2 border-t border-line pt-3">
                <Button variant="secondary" size="xs" onClick={() => reorderSelectedPanel(-1)} className="flex-1">
                  <ArrowDown className="h-3 w-3" />
                  Back
                </Button>
                <Button variant="secondary" size="xs" onClick={() => reorderSelectedPanel(1)} className="flex-1">
                  <ArrowUp className="h-3 w-3" />
                  Front
                </Button>
              </div>

              <Button variant="danger" size="xs" onClick={handleDeleteSelected} className="w-full">
                <Trash2 className="h-3 w-3" />
                Delete Panel
              </Button>
            </div>
          ) : selectedBubble ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <Label>Bubble Style</Label>
                <select
                  value={selectedBubble.style}
                  onChange={(e) => {
                    const style = e.target.value as BubbleStyle;
                    const updated = bubbles.map((b) =>
                      b.id === selectedBubble.id ? { ...b, style } : b
                    );
                    setBubbles(updated);
                    pushHistory({ panels, bubbles: updated });
                  }}
                  className="h-8 w-full rounded-[3px] border border-line-default bg-elevated px-2 text-xs text-fg"
                >
                  {BUBBLE_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label>Speaker</Label>
                <Input
                  value={selectedBubble.speakerLabel}
                  list="verse-cast-list"
                  onChange={(e) =>
                    setBubbles((prev) =>
                      prev.map((b) =>
                        b.id === selectedBubble.id ? { ...b, speakerLabel: e.target.value } : b
                      )
                    )
                  }
                  placeholder="Speaker name"
                  className="h-8 text-xs"
                />
                <datalist id="verse-cast-list">
                  {characters.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <Label>Dialogue Text (Vector Rendered)</Label>
                <Textarea
                  rows={4}
                  value={selectedBubble.text}
                  onChange={(e) =>
                    setBubbles((prev) =>
                      prev.map((b) =>
                        b.id === selectedBubble.id ? { ...b, text: e.target.value } : b
                      )
                    )
                  }
                  className="text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Tail</Label>
                  <select
                    value={selectedBubble.tailDirection}
                    onChange={(e) =>
                      setBubbles((prev) =>
                        prev.map((b) =>
                          b.id === selectedBubble.id
                            ? { ...b, tailDirection: e.target.value as TailDirection }
                            : b
                        )
                      )
                    }
                    className="h-8 w-full rounded-[3px] border border-line-default bg-elevated px-2 text-xs text-fg"
                  >
                    {TAILS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Font Size</Label>
                  <Input
                    type="number"
                    min={8}
                    max={48}
                    value={selectedBubble.fontSize}
                    onChange={(e) =>
                      setBubbles((prev) =>
                        prev.map((b) =>
                          b.id === selectedBubble.id
                            ? { ...b, fontSize: Number(e.target.value) }
                            : b
                        )
                      )
                    }
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <Button variant="danger" size="xs" onClick={handleDeleteSelected} className="w-full">
                <Trash2 className="h-3 w-3" />
                Delete Bubble
              </Button>
            </div>
          ) : activePage ? (
            <div className="space-y-4 text-xs">
              <p className="text-fg-secondary leading-relaxed">
                Click any panel or speech bubble on the canvas to drag, resize, crop artwork, or edit crisp vector dialogue.
              </p>
              <div className="space-y-1.5">
                <Label>Apply Layout Template</Label>
                <div className="space-y-1">
                  {LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        const preset = makePresetPanels(activePage.id, opt.key);
                        setPanels(preset);
                        setSelected(null);
                        pushHistory({ panels: preset, bubbles });
                        toast.info(`Applied ${opt.label} layout`);
                      }}
                      className="w-full rounded-[3px] border border-line bg-surface px-2.5 py-1.5 text-left text-xs text-fg-secondary hover:border-accent hover:text-fg cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-line pt-3 font-mono text-[10px] text-fg-muted space-y-1">
                <p>⌘S — Save composition</p>
                <p>⌘Z / ⌘⇧Z — Undo / Redo</p>
                <p>Delete — Remove selected item</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-fg-muted">Create a page to begin composing.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
