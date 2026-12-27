"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  History,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import * as Y from "yjs";
import { toast } from "sonner";
import {
  DEFAULT_CAPABILITIES_BY_MODE,
  type AiCapabilityMap,
  type CommentThreadDto,
  type CreationMode,
  type DialogueDelivery,
  type DocumentVersionDto,
  type PresenceMemberDto,
  type SceneDto,
  type StoryArcDto,
} from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import {
  base64ToUint8,
  createCollabSocket,
  uint8ToBase64,
  type PresencePayload,
} from "@/lib/realtime/collab-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import { AutosaveIndicator, type SaveStatus } from "@/components/verse/autosave-indicator";
import { CreationModeBadge } from "@/components/verse/creation-mode-badge";
import { EmptyState } from "@/components/verse/empty-state";
import { RichTextEditor } from "@/features/story/rich-text-editor";
import { AiAssistancePanel } from "@/features/story/ai-assistance-panel";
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

type InspectorTab = "history" | "comments" | "ai";
const DELIVERIES: DialogueDelivery[] = [
  "SPEECH",
  "THOUGHT",
  "SHOUT",
  "WHISPER",
  "NARRATION",
];

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Failed to communicate with the API.";
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function plainTextToSafeHtml(text: string): string {
  const parts = text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`);
  return parts.join("");
}

function findScene(tree: StoryArcDto[], sceneId: string | null): SceneDto | null {
  if (!sceneId) return null;
  for (const arc of tree) {
    for (const ch of arc.chapters) {
      const found = ch.scenes.find((s) => s.id === sceneId);
      if (found) return found;
    }
  }
  return null;
}

export default function StoryStudioPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [tree, setTree] = React.useState<StoryArcDto[]>([]);
  const [creationMode, setCreationMode] = React.useState<CreationMode>("LIMITED_AI");
  const [aiCapabilities, setAiCapabilities] = React.useState<AiCapabilityMap>(
    DEFAULT_CAPABILITIES_BY_MODE.LIMITED_AI
  );
  const [presence, setPresence] = React.useState<PresenceMemberDto[]>([]);
  const [collabConnected, setCollabConnected] = React.useState(false);
  const socketRef = React.useRef<ReturnType<typeof createCollabSocket> | null>(null);
  const yDocRef = React.useRef<Y.Doc | null>(null);
  const activeSceneIdRef = React.useRef<string | null>(null);
  const isRemoteYjsRef = React.useRef(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [expandedArcs, setExpandedArcs] = React.useState<Record<string, boolean>>({});
  const [activeSceneId, setActiveSceneId] = React.useState<string | null>(null);
  const [syncVersion, setSyncVersion] = React.useState(0);

  // Active editor buffer
  const [sceneTitle, setSceneTitle] = React.useState("");
  const [sceneSummary, setSceneSummary] = React.useState("");
  const [sceneStatus, setSceneStatus] = React.useState<"DRAFT" | "IN_REVIEW" | "APPROVED">("DRAFT");
  const [editorHtml, setEditorHtml] = React.useState("");
  const [editorJson, setEditorJson] = React.useState<Record<string, unknown> | null>(null);
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>("saved");

  // Inspector
  const [inspectorOpen, setInspectorOpen] = React.useState(true);
  const [inspectorTab, setInspectorTab] = React.useState<InspectorTab>("history");
  const [versions, setVersions] = React.useState<DocumentVersionDto[]>([]);
  const [threads, setThreads] = React.useState<CommentThreadDto[]>([]);
  const [snapshotLabel, setSnapshotLabel] = React.useState("");
  const [newCommentBody, setNewCommentBody] = React.useState("");
  const [replyDrafts, setReplyDrafts] = React.useState<Record<string, string>>({});

  // Dialogue form
  const [speaker, setSpeaker] = React.useState("");
  const [lineText, setLineText] = React.useState("");
  const [emotionCue, setEmotionCue] = React.useState("");
  const [delivery, setDelivery] = React.useState<DialogueDelivery>("SPEECH");

  // Hierarchy creation modals
  const [arcModal, setArcModal] = React.useState(false);
  const [arcTitle, setArcTitle] = React.useState("");
  const [arcSummary, setArcSummary] = React.useState("");
  const [chapterModalForArc, setChapterModalForArc] = React.useState<string | null>(null);
  const [chapterTitle, setChapterTitle] = React.useState("");
  const [sceneModalForChapter, setSceneModalForChapter] = React.useState<string | null>(null);
  const [newSceneTitle, setNewSceneTitle] = React.useState("");

  const activeScene = React.useMemo(() => findScene(tree, activeSceneId), [tree, activeSceneId]);

  const hydrateScene = React.useCallback((scene: SceneDto | null) => {
    if (!scene) return;
    setSceneTitle(scene.title);
    setSceneSummary(scene.summary ?? "");
    setSceneStatus(scene.status);
    setEditorHtml(scene.proseContent ?? "");
    setEditorJson(scene.tiptapJson ?? null);
    setSaveStatus("saved");
  }, []);

  const loadTree = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [arcs, proj] = await Promise.all([
        verseApi.story.getTree(projectId),
        verseApi.projects.get(projectId).catch(() => null),
      ]);
      if (proj) {
        setCreationMode(proj.creationMode);
        setAiCapabilities(proj.aiCapabilities);
      }
      setTree(arcs);

      const expanded: Record<string, boolean> = {};
      let firstSceneId: string | null = null;
      for (const a of arcs) {
        expanded[a.id] = true;
        if (!firstSceneId) {
          for (const ch of a.chapters) {
            if (ch.scenes[0]) {
              firstSceneId = ch.scenes[0].id;
              break;
            }
          }
        }
      }
      setExpandedArcs((prev) => ({ ...expanded, ...prev }));
      setActiveSceneId((prev) => (prev && findScene(arcs, prev) ? prev : firstSceneId));
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadTree();
  }, [loadTree]);

  activeSceneIdRef.current = activeSceneId;

  // Socket.IO presence & Yjs collaborative sync room lifecycle
  React.useEffect(() => {
    const socket = createCollabSocket();
    socketRef.current = socket;

    const applyRemoteToEditor = (doc: Y.Doc) => {
      const mergedPlain = doc.getText("prose").toString();
      const safeHtml = plainTextToSafeHtml(mergedPlain);
      setEditorHtml(safeHtml);
      setEditorJson(null);
      setSyncVersion((v) => v + 1);
    };

    const handleConnect = () => {
      setCollabConnected(true);
      const currentSceneId = activeSceneIdRef.current;
      socket.emit("room:join", { projectId, sceneId: currentSceneId });
      if (currentSceneId) {
        socket.emit("yjs:sync-request", { projectId, sceneId: currentSceneId });
      }
    };
    const handleDisconnect = () => setCollabConnected(false);
    const handlePresence = (payload: PresencePayload) => {
      if (payload.projectId === projectId) {
        setPresence(payload.members);
      }
    };
    const handleSyncState = (payload: {
      projectId: string;
      sceneId: string;
      stateBase64: string;
    }) => {
      const doc = yDocRef.current;
      if (!doc || payload.sceneId !== doc.guid || !payload.stateBase64) return;
      isRemoteYjsRef.current = true;
      try {
        Y.applyUpdate(doc, base64ToUint8(payload.stateBase64), "remote");
        if (doc.getText("prose").length > 0) {
          applyRemoteToEditor(doc);
        }
      } finally {
        isRemoteYjsRef.current = false;
      }
    };
    const handleRemoteUpdate = (payload: {
      sceneId: string;
      updateBase64: string;
    }) => {
      const doc = yDocRef.current;
      if (!doc || payload.sceneId !== doc.guid) return;
      isRemoteYjsRef.current = true;
      try {
        Y.applyUpdate(doc, base64ToUint8(payload.updateBase64), "remote");
        applyRemoteToEditor(doc);
      } finally {
        isRemoteYjsRef.current = false;
      }
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleDisconnect);
    socket.on("presence:update", handlePresence);
    socket.on("yjs:sync-state", handleSyncState);
    socket.on("yjs:update", handleRemoteUpdate);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleDisconnect);
      socket.off("presence:update", handlePresence);
      socket.off("yjs:sync-state", handleSyncState);
      socket.off("yjs:update", handleRemoteUpdate);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [projectId]);

  // Re-bind Y.Doc & scene room focus whenever active scene changes
  React.useEffect(() => {
    if (!activeSceneId) return;
    const doc = new Y.Doc({ guid: activeSceneId });
    yDocRef.current = doc;

    const handleDocUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === "remote" || isRemoteYjsRef.current) return;
      socketRef.current?.emit("yjs:update", {
        projectId,
        sceneId: activeSceneId,
        updateBase64: uint8ToBase64(update),
      });
    };
    doc.on("update", handleDocUpdate);

    if (socketRef.current?.connected) {
      socketRef.current.emit("scene:focus", { projectId, sceneId: activeSceneId });
      socketRef.current.emit("yjs:sync-request", { projectId, sceneId: activeSceneId });
    }

    return () => {
      doc.off("update", handleDocUpdate);
      doc.destroy();
      if (yDocRef.current === doc) yDocRef.current = null;
    };
  }, [activeSceneId, projectId]);

  React.useEffect(() => {
    hydrateScene(activeScene);
    setSyncVersion((v) => v + 1);
    if (!activeScene) {
      setVersions([]);
      setThreads([]);
      return;
    }
    void Promise.all([
      verseApi.story.listVersions(projectId, activeScene.id).then(setVersions).catch(() => setVersions([])),
      verseApi.comments
        .list(projectId, "SCENE", activeScene.id)
        .then(setThreads)
        .catch(() => setThreads([])),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSceneId, projectId]);

  const patchSceneInTree = React.useCallback((updated: SceneDto) => {
    setTree((prev) =>
      prev.map((arc) => ({
        ...arc,
        chapters: arc.chapters.map((ch) => ({
          ...ch,
          scenes: ch.scenes.map((sc) => (sc.id === updated.id ? updated : sc)),
        })),
      }))
    );
  }, []);

  const handleSaveScene = React.useCallback(async () => {
    if (!activeScene) return;
    setSaveStatus("saving");
    try {
      const updated = await verseApi.story.updateScene(projectId, activeScene.id, {
        title: sceneTitle.trim() || activeScene.title,
        summary: sceneSummary,
        proseContent: editorHtml,
        tiptapJson: editorJson,
        status: sceneStatus,
        expectedVersion: activeScene.version,
      });
      patchSceneInTree(updated);
      setSaveStatus("saved");
      toast.success("Scene saved");
    } catch (err) {
      setSaveStatus("error");
      if (err instanceof ApiClientError && err.code === "VERSION_CONFLICT") {
        toast.error("Version conflict: another collaborator saved this scene. Reload to merge.");
      } else {
        toast.error(errMsg(err));
      }
    }
  }, [
    activeScene,
    editorHtml,
    editorJson,
    patchSceneInTree,
    projectId,
    sceneStatus,
    sceneSummary,
    sceneTitle,
  ]);

  const handleCreateArc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!arcTitle.trim()) return;
    try {
      const created = await verseApi.story.createArc(projectId, {
        title: arcTitle.trim(),
        summary: arcSummary.trim(),
      });
      setTree((prev) => [...prev, created]);
      setExpandedArcs((prev) => ({ ...prev, [created.id]: true }));
      setArcTitle("");
      setArcSummary("");
      setArcModal(false);
      toast.success("Story arc created");
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleCreateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterModalForArc || !chapterTitle.trim()) return;
    try {
      const ch = await verseApi.story.createChapter(projectId, chapterModalForArc, {
        title: chapterTitle.trim(),
      });
      setTree((prev) =>
        prev.map((a) =>
          a.id === chapterModalForArc ? { ...a, chapters: [...a.chapters, ch] } : a
        )
      );
      setChapterTitle("");
      setChapterModalForArc(null);
      toast.success("Chapter added");
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleCreateScene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sceneModalForChapter || !newSceneTitle.trim()) return;
    try {
      const sc = await verseApi.story.createScene(projectId, sceneModalForChapter, {
        title: newSceneTitle.trim(),
      });
      setTree((prev) =>
        prev.map((a) => ({
          ...a,
          chapters: a.chapters.map((ch) =>
            ch.id === sceneModalForChapter ? { ...ch, scenes: [...ch.scenes, sc] } : ch
          ),
        }))
      );
      setActiveSceneId(sc.id);
      setNewSceneTitle("");
      setSceneModalForChapter(null);
      toast.success("Scene opened");
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleAddDialogue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScene || !speaker.trim() || !lineText.trim()) return;
    try {
      const line = await verseApi.story.addDialogue(projectId, activeScene.id, {
        speakerLabel: speaker.trim(),
        lineText: lineText.trim(),
        emotionCue: emotionCue.trim(),
        deliveryStyle: delivery,
      });
      patchSceneInTree({
        ...activeScene,
        dialogueLines: [...activeScene.dialogueLines, line],
      });
      setLineText("");
      setEmotionCue("");
      toast.success("Dialogue line appended");
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleDeleteDialogue = async (lineId: string) => {
    if (!activeScene) return;
    try {
      await verseApi.story.deleteDialogue(projectId, lineId);
      patchSceneInTree({
        ...activeScene,
        dialogueLines: activeScene.dialogueLines.filter((l) => l.id !== lineId),
      });
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScene) return;
    try {
      const snap = await verseApi.story.createSnapshot(
        projectId,
        activeScene.id,
        snapshotLabel.trim() || `Manual draft v${activeScene.version}`
      );
      setVersions((prev) => [snap, ...prev]);
      setSnapshotLabel("");
      toast.success(`Snapshot v${snap.versionNumber} saved`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleRestore = async (versionId: string, versionNumber: number) => {
    if (!activeScene) return;
    try {
      const restored = await verseApi.story.restoreVersion(
        projectId,
        activeScene.id,
        versionId
      );
      patchSceneInTree(restored);
      hydrateScene(restored);
      setSyncVersion((v) => v + 1);
      const updatedVersions = await verseApi.story.listVersions(projectId, activeScene.id);
      setVersions(updatedVersions);
      toast.success(`Restored scene from v${versionNumber}`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleCreateComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScene || !newCommentBody.trim()) return;
    try {
      const thread = await verseApi.comments.createThread(projectId, {
        targetType: "SCENE",
        targetId: activeScene.id,
        body: newCommentBody.trim(),
      });
      setThreads((prev) => [thread, ...prev]);
      setNewCommentBody("");
      toast.success("Comment posted");
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleReply = async (threadId: string) => {
    const text = (replyDrafts[threadId] ?? "").trim();
    if (!text) return;
    try {
      const reply = await verseApi.comments.reply(projectId, threadId, text);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId ? { ...t, comments: [...t.comments, reply] } : t
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [threadId]: "" }));
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleToggleThread = async (thread: CommentThreadDto) => {
    const next = thread.status === "OPEN" ? "RESOLVED" : "OPEN";
    try {
      await verseApi.comments.setStatus(projectId, thread.id, next);
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, status: next } : t))
      );
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-3.5rem)]">
      {/* Dialogs */}
      <Dialog open={arcModal} onOpenChange={setArcModal}>
        <DialogContent className="rounded-[4px]">
          <DialogHeader>
            <DialogTitle>New Story Arc</DialogTitle>
            <DialogDescription>Group chapters around a dramatic movement or volume.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateArc} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label>Arc Title</Label>
              <Input
                value={arcTitle}
                onChange={(e) => setArcTitle(e.target.value)}
                placeholder="Act I — The Falling Tide"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Summary</Label>
              <Textarea
                rows={3}
                value={arcSummary}
                onChange={(e) => setArcSummary(e.target.value)}
                placeholder="Core tension and turning point…"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setArcModal(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">Create Arc</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(chapterModalForArc)} onOpenChange={(o) => !o && setChapterModalForArc(null)}>
        <DialogContent className="rounded-[4px]">
          <DialogHeader>
            <DialogTitle>New Chapter</DialogTitle>
            <DialogDescription>Add a numbered chapter inside the selected arc.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateChapter} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label>Chapter Title</Label>
              <Input
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                placeholder="Rain Over the Breakwater"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setChapterModalForArc(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">Add Chapter</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(sceneModalForChapter)} onOpenChange={(o) => !o && setSceneModalForChapter(null)}>
        <DialogContent className="rounded-[4px]">
          <DialogHeader>
            <DialogTitle>New Scene</DialogTitle>
            <DialogDescription>Create an editable scene manuscript with TipTap & dialogue lines.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateScene} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label>Scene Title</Label>
              <Input
                value={newSceneTitle}
                onChange={(e) => setNewSceneTitle(e.target.value)}
                placeholder="The Rooftop Confrontation"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setSceneModalForChapter(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">Create Scene</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            物語 · Story Studio
          </span>
          <CreationModeBadge mode={creationMode} />
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 font-mono text-[10px]",
              collabConnected
                ? "border-creator/40 bg-creator/10 text-creator"
                : "border-line bg-elevated text-fg-muted"
            )}
            title="Real-time Socket.IO & Yjs sync status"
          >
            {collabConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {collabConnected ? `Live · ${presence.length || 1}` : "Offline"}
          </span>
          {presence.length > 0 && (
            <div className="hidden sm:flex items-center -space-x-1.5">
              {presence.slice(0, 5).map((m) => (
                <span
                  key={m.socketId}
                  title={`${m.displayName} (${m.role})`}
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-surface text-[9px] font-semibold text-white"
                  style={{ backgroundColor: m.avatarColor || "#C63A2A" }}
                >
                  {m.displayName.slice(0, 2).toUpperCase()}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {activeScene && (
            <>
              <AutosaveIndicator status={saveStatus} />
              <select
                aria-label="Scene status"
                value={sceneStatus}
                onChange={(e) =>
                  setSceneStatus(e.target.value as "DRAFT" | "IN_REVIEW" | "APPROVED")
                }
                className="h-7 rounded-[3px] border border-line-default bg-elevated px-2 font-mono text-[10px] uppercase tracking-[0.06em] text-fg focus:outline-none focus:border-accent"
              >
                <option value="DRAFT">Draft</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="APPROVED">Approved</option>
              </select>
              <Button size="xs" onClick={handleSaveScene} disabled={saveStatus === "saving"}>
                <Save className="h-3 w-3" />
                Save (v{activeScene.version})
              </Button>
            </>
          )}
          <Button
            variant={inspectorOpen ? "secondary" : "outline"}
            size="xs"
            onClick={() => setInspectorOpen((o) => !o)}
          >
            {inspectorOpen ? "Hide Inspector" : "History & Notes"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4">
          <ApiErrorBanner message={error} onRetry={loadTree} />
        </div>
      )}

      {/* 3-Pane Manuscript Desk */}
      <div
        className={cn(
          "flex-1 grid grid-cols-1",
          inspectorOpen
            ? "lg:grid-cols-[260px_1fr_320px]"
            : "lg:grid-cols-[260px_1fr]"
        )}
      >
        {/* Left Pane: Arc -> Chapter -> Scene Hierarchy */}
        <aside className="border-b lg:border-b-0 lg:border-r border-line bg-surface/60 flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
              Manuscript Tree
            </span>
            <Button variant="ghost" size="xs" onClick={() => setArcModal(true)}>
              <Plus className="h-3 w-3" />
              Arc
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-9 animate-pulse rounded-[3px] bg-subtle" />
                ))}
              </div>
            ) : tree.length === 0 ? (
              <div className="p-3 text-center space-y-2">
                <p className="text-xs text-fg-muted">No story arcs yet.</p>
                <Button size="xs" onClick={() => setArcModal(true)}>
                  <Plus className="h-3 w-3" />
                  Create First Arc
                </Button>
              </div>
            ) : (
              tree.map((arc) => {
                const open = expandedArcs[arc.id] ?? true;
                return (
                  <div key={arc.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-1 rounded-[3px] px-1.5 py-1 hover:bg-subtle/60">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedArcs((prev) => ({ ...prev, [arc.id]: !open }))
                        }
                        className="flex items-center gap-1.5 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        {open ? (
                          <ChevronDown className="h-3 w-3 text-fg-muted shrink-0" />
                        ) : (
                          <ChevronRight className="h-3 w-3 text-fg-muted shrink-0" />
                        )}
                        <span className="font-display text-xs font-semibold truncate">
                          {arc.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        title="Add chapter"
                        onClick={() => setChapterModalForArc(arc.id)}
                        className="text-fg-muted hover:text-accent p-0.5 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    {open && (
                      <div className="pl-4 space-y-2 border-l border-line ml-2.5">
                        {arc.chapters.map((ch) => (
                          <div key={ch.id} className="space-y-1">
                            <div className="flex items-center justify-between gap-1 px-1.5 py-0.5">
                              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-fg-muted truncate">
                                Ch.{ch.chapterNumber} · {ch.title}
                              </span>
                              <button
                                type="button"
                                title="Add scene"
                                onClick={() => setSceneModalForChapter(ch.id)}
                                className="text-fg-muted hover:text-accent p-0.5 cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            {ch.scenes.map((sc) => {
                              const active = sc.id === activeSceneId;
                              return (
                                <button
                                  key={sc.id}
                                  type="button"
                                  onClick={() => setActiveSceneId(sc.id)}
                                  className={cn(
                                    "w-full text-left rounded-[3px] px-2.5 py-1.5 transition-colors cursor-pointer flex items-center justify-between gap-2",
                                    active
                                      ? "bg-accent-soft text-accent border border-accent/30"
                                      : "text-fg-secondary hover:bg-subtle hover:text-fg border border-transparent"
                                  )}
                                >
                                  <span className="text-xs truncate">{sc.title}</span>
                                  <span className="font-mono text-[9px] opacity-70 shrink-0">
                                    {sc.wordCount}w
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Center Pane: Distraction-Free TipTap Manuscript & Dialogue Lines */}
        <main className="p-5 lg:p-7 space-y-6 overflow-y-auto">
          {!activeScene ? (
            <EmptyState
              icon={BookMarked}
              title="Select or create a scene"
              description="Organize your manga into Story Arcs, Chapters, and Scenes. Each scene supports rich TipTap writing, structured dialogue lines, immutable version snapshots, and anchored comments."
              action={
                <Button size="sm" onClick={() => setArcModal(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Create Story Arc
                </Button>
              }
            />
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {/* Mode Policy Strip */}
              {creationMode === "CREATOR" ? (
                <div className="flex items-center gap-2 rounded-[3px] border border-line bg-elevated/60 px-3.5 py-2 text-[11px] text-fg-secondary">
                  <Lock className="h-3.5 w-3.5 text-creator shrink-0" />
                  <span>
                    <strong className="text-fg">Creator Mode active.</strong> All AI writing operations are locked on the server. 100% manual authorship.
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-[3px] border border-line bg-elevated/60 px-3.5 py-2 text-[11px] text-fg-secondary">
                  <Sparkles className="h-3.5 w-3.5 text-accent shrink-0" />
                  <span>
                    {creationMode === "AI_ASSISTANCE"
                      ? "AI Assistance Mode enabled — Phase 4 proposals will always require manual approval before updating prose."
                      : "Limited AI Mode — only owner-permitted capabilities may assist once Phase 4 connects."}
                  </span>
                </div>
              )}

              {/* Scene Heading */}
              <div className="space-y-2">
                <input
                  value={sceneTitle}
                  onChange={(e) => setSceneTitle(e.target.value)}
                  className="w-full bg-transparent font-display text-3xl font-semibold tracking-[-0.025em] text-fg focus:outline-none border-b border-transparent focus:border-line pb-1"
                  aria-label="Scene title"
                />
                <input
                  value={sceneSummary}
                  onChange={(e) => setSceneSummary(e.target.value)}
                  placeholder="One-line scene beat or camera premise…"
                  className="w-full bg-transparent text-xs text-fg-secondary placeholder:text-fg-muted focus:outline-none"
                  aria-label="Scene summary"
                />
              </div>

              {/* TipTap Rich Text Manuscript Editor */}
              <RichTextEditor
                documentKey={activeScene.id}
                forceSyncVersion={syncVersion}
                initialHtml={editorHtml}
                initialJson={editorJson}
                onChange={({ html, json }) => {
                  setEditorHtml(html);
                  setEditorJson(json);
                  const doc = yDocRef.current;
                  if (doc && collabConnected && !isRemoteYjsRef.current) {
                    const plain = html.replace(/<[^>]+>/g, "").trim();
                    const yText = doc.getText("prose");
                    if (yText.toString() !== plain) {
                      doc.transact(() => {
                        yText.delete(0, yText.length);
                        if (plain) yText.insert(0, plain);
                      }, "local");
                    }
                  }
                }}
                onSaveShortcut={() => void handleSaveScene()}
              />

              {/* Structured Manga Dialogue Script */}
              <section className="rounded-[4px] border border-line bg-surface p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold">Dialogue Script</h2>
                    <p className="text-[11px] text-fg-secondary">
                      Structured lines feed directly into speech bubbles in the Manga Composer (Phase 5).
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-fg-muted">
                    {activeScene.dialogueLines.length} lines
                  </span>
                </div>

                {activeScene.dialogueLines.length > 0 && (
                  <ul className="space-y-2">
                    {activeScene.dialogueLines.map((line) => (
                      <li
                        key={line.id}
                        className="group flex items-start justify-between gap-3 rounded-[3px] border border-line bg-elevated/50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-fg">
                              {line.speakerLabel}
                            </span>
                            <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-accent border border-accent/30 bg-accent-soft px-1.5 py-0.5 rounded-[2px]">
                              {line.deliveryStyle}
                            </span>
                            {line.emotionCue && (
                              <span className="font-mono text-[10px] text-fg-muted italic">
                                ({line.emotionCue})
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-fg leading-relaxed">
                            {line.lineText}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Delete dialogue line"
                          onClick={() => handleDeleteDialogue(line.id)}
                          className="opacity-50 group-hover:opacity-100 text-fg-muted hover:text-danger p-1 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={handleAddDialogue} className="space-y-2.5 pt-2 border-t border-line/60">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      value={speaker}
                      onChange={(e) => setSpeaker(e.target.value)}
                      placeholder="Speaker (e.g. Ren)"
                      className="h-8 text-xs rounded-[3px]"
                      required
                    />
                    <select
                      value={delivery}
                      onChange={(e) => setDelivery(e.target.value as DialogueDelivery)}
                      className="h-8 rounded-[3px] border border-line-default bg-surface px-2 text-xs text-fg focus:outline-none focus:border-accent"
                    >
                      {DELIVERIES.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <Input
                      value={emotionCue}
                      onChange={(e) => setEmotionCue(e.target.value)}
                      placeholder="Emotion cue (quiet, tense…)"
                      className="h-8 text-xs rounded-[3px]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={lineText}
                      onChange={(e) => setLineText(e.target.value)}
                      placeholder="Spoken line, internal monologue, or narration…"
                      className="h-9 text-sm rounded-[3px]"
                      required
                    />
                    <Button type="submit" variant="secondary" size="sm">
                      Add Line
                    </Button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </main>

        {/* Right Pane: Immutable Version History & Anchored Comments */}
        {inspectorOpen && (
          <aside className="border-t lg:border-t-0 lg:border-l border-line bg-surface/60 flex flex-col">
            <div className="grid grid-cols-3 border-b border-line">
              <button
                type="button"
                onClick={() => setInspectorTab("history")}
                className={cn(
                  "flex items-center justify-center gap-1 py-2.5 text-[11px] font-medium border-b-2 cursor-pointer",
                  inspectorTab === "history"
                    ? "border-accent text-fg"
                    : "border-transparent text-fg-secondary hover:text-fg"
                )}
              >
                <History className="h-3.5 w-3.5" />
                v{versions.length}
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("comments")}
                className={cn(
                  "flex items-center justify-center gap-1 py-2.5 text-[11px] font-medium border-b-2 cursor-pointer",
                  inspectorTab === "comments"
                    ? "border-accent text-fg"
                    : "border-transparent text-fg-secondary hover:text-fg"
                )}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Notes ({threads.length})
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("ai")}
                className={cn(
                  "flex items-center justify-center gap-1 py-2.5 text-[11px] font-medium border-b-2 cursor-pointer",
                  inspectorTab === "ai"
                    ? "border-accent text-fg"
                    : "border-transparent text-fg-secondary hover:text-fg"
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Desk
              </button>
            </div>

            {inspectorTab === "ai" ? (
              <AiAssistancePanel
                projectId={projectId}
                sceneId={activeScene?.id ?? null}
                sceneTitle={sceneTitle}
                sceneProse={editorHtml}
                creationMode={creationMode}
                capabilities={aiCapabilities}
                onApproved={() => {
                  void loadTree();
                  if (activeScene) {
                    void verseApi.story
                      .listVersions(projectId, activeScene.id)
                      .then(setVersions)
                      .catch(() => undefined);
                  }
                }}
              />
            ) : !activeScene ? (
              <p className="p-4 text-xs text-fg-muted">
                Open a scene to inspect version snapshots and anchored review threads.
              </p>
            ) : inspectorTab === "history" ? (
              <div className="p-4 space-y-4 overflow-y-auto flex-1">
                <form onSubmit={handleSnapshot} className="space-y-2 border-b border-line pb-4">
                  <Label htmlFor="snap-label">Save Immutable Snapshot</Label>
                  <div className="flex gap-2">
                    <Input
                      id="snap-label"
                      value={snapshotLabel}
                      onChange={(e) => setSnapshotLabel(e.target.value)}
                      placeholder="Pre-rewrite checkpoint"
                      className="h-8 text-xs rounded-[3px]"
                    />
                    <Button type="submit" size="xs">
                      Pin
                    </Button>
                  </div>
                </form>

                {versions.length === 0 ? (
                  <p className="text-xs text-fg-muted italic">
                    No snapshots pinned yet. Pin checkpoints before major edits.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {versions.map((v) => (
                      <li
                        key={v.id}
                        className="rounded-[3px] border border-line bg-surface p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-fg">
                              v{v.versionNumber} · {v.label}
                            </p>
                            <p className="font-mono text-[10px] text-fg-muted mt-0.5">
                              {v.createdByName} · {new Date(v.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => handleRestore(v.id, v.versionNumber)}
                          className="w-full"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore this draft
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="p-4 space-y-4 overflow-y-auto flex-1">
                <form onSubmit={handleCreateComment} className="space-y-2 border-b border-line pb-4">
                  <Label htmlFor="new-thread">New Scene Note</Label>
                  <Textarea
                    id="new-thread"
                    rows={2}
                    value={newCommentBody}
                    onChange={(e) => setNewCommentBody(e.target.value)}
                    placeholder="Flag pacing, continuity, or panel rhythm…"
                    className="text-xs rounded-[3px] min-h-[64px]"
                    required
                  />
                  <Button type="submit" size="xs" className="w-full">
                    Post Review Thread
                  </Button>
                </form>

                {threads.length === 0 ? (
                  <p className="text-xs text-fg-muted italic">No review notes on this scene yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {threads.map((thread) => (
                      <li
                        key={thread.id}
                        className={cn(
                          "rounded-[3px] border p-3 space-y-2.5",
                          thread.status === "RESOLVED"
                            ? "border-line bg-surface/40 opacity-75"
                            : "border-line-default bg-surface"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-fg-muted">
                            {thread.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleThread(thread)}
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-accent hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {thread.status === "OPEN" ? "Resolve" : "Reopen"}
                          </button>
                        </div>

                        <div className="space-y-2">
                          {thread.comments.map((c) => (
                            <div key={c.id} className="text-xs">
                              <span className="font-semibold text-fg">{c.authorName}: </span>
                              <span className="text-fg-secondary">{c.body}</span>
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-1.5 pt-1 border-t border-line/60">
                          <Input
                            value={replyDrafts[thread.id] ?? ""}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))
                            }
                            placeholder="Reply…"
                            className="h-7 text-[11px] rounded-[3px]"
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            size="xs"
                            onClick={() => handleReply(thread.id)}
                          >
                            Send
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
