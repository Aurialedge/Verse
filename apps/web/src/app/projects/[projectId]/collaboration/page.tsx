"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  Copy,
  MessageSquare,
  Trash2,
  UserPlus,
  Users,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ActivityEntryDto,
  CommentThreadDto,
  PresenceMemberDto,
  ProjectMemberDto,
  RoleKey,
} from "@verse/shared-types";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";
import { createCollabSocket, type PresencePayload } from "@/lib/realtime/collab-client";
import { ApiErrorBanner } from "@/components/verse/api-state-banner";
import { ConfirmDialog } from "@/components/verse/confirm-dialog";
import { EmptyState } from "@/components/verse/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ASSIGNABLE_ROLES: Array<Exclude<RoleKey, "OWNER">> = [
  "ADMIN",
  "WRITER",
  "ILLUSTRATOR",
  "EDITOR",
  "VIEWER",
];

function errMsg(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Failed to communicate with the API.";
}

export default function CollaborationModulePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [members, setMembers] = React.useState<ProjectMemberDto[]>([]);
  const [threads, setThreads] = React.useState<CommentThreadDto[]>([]);
  const [activities, setActivities] = React.useState<ActivityEntryDto[]>([]);
  const [presence, setPresence] = React.useState<PresenceMemberDto[]>([]);
  const [rightTab, setRightTab] = React.useState<"threads" | "activity">("threads");
  const [threadFilter, setThreadFilter] = React.useState<"ALL" | "OPEN" | "RESOLVED">("ALL");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Invite form
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<Exclude<RoleKey, "OWNER">>("WRITER");
  const [inviting, setInviting] = React.useState(false);
  const [lastToken, setLastToken] = React.useState<string | null>(null);

  // Reply state
  const [replyDrafts, setReplyDrafts] = React.useState<Record<string, string>>({});
  const [removeTarget, setRemoveTarget] = React.useState<ProjectMemberDto | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, t, a] = await Promise.all([
        verseApi.projects.listMembers(projectId),
        verseApi.comments.list(projectId),
        verseApi.projects.activity(projectId).catch(() => []),
      ]);
      setMembers(m);
      setThreads(t);
      setActivities(a);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  React.useEffect(() => {
    const socket = createCollabSocket();
    socket.on("connect", () => socket.emit("room:join", { projectId }));
    socket.on("presence:update", (payload: PresencePayload) => {
      if (payload.projectId === projectId) setPresence(payload.members);
    });
    return () => {
      socket.disconnect();
    };
  }, [projectId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const res = await verseApi.projects.inviteMember(projectId, {
        email: inviteEmail.trim(),
        roleKey: inviteRole,
      });
      setLastToken(res.inviteToken);
      setInviteEmail("");
      toast.success("Invitation created — copy the one-time token below");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: ProjectMemberDto, nextRole: RoleKey) => {
    try {
      await verseApi.projects.changeMemberRole(projectId, member.userId, nextRole);
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m))
      );
      toast.success(`Updated ${member.displayName} to ${nextRole}`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    try {
      await verseApi.projects.removeMember(projectId, removeTarget.userId);
      setMembers((prev) => prev.filter((m) => m.id !== removeTarget.id));
      toast.success(`Removed ${removeTarget.displayName}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setRemoveTarget(null);
    }
  };

  const handleReply = async (threadId: string) => {
    const body = (replyDrafts[threadId] ?? "").trim();
    if (!body) return;
    try {
      const reply = await verseApi.comments.reply(projectId, threadId, body);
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

  const handleToggleStatus = async (thread: CommentThreadDto) => {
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

  const visibleThreads =
    threadFilter === "ALL"
      ? threads
      : threads.filter((t) => t.status === threadFilter);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 lg:px-8 space-y-6">
      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
        title={`Remove ${removeTarget?.displayName ?? "member"}?`}
        description="They immediately lose access to this project workspace. Owners cannot be removed without transferring ownership."
        confirmLabel="Remove member"
        onConfirm={handleRemoveMember}
      />

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            共同制作 · Studio Collaboration
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.025em]">
            Collaboration
          </h1>
          <p className="mt-1 text-xs text-fg-secondary">
            Manage collaborators, project roles, one-time invite tokens, activity logs, and review threads across scenes, characters, and assets.
          </p>
        </div>
        {presence.length > 0 && (
          <div className="flex items-center gap-2 rounded-[3px] border border-creator/40 bg-creator/10 px-3 py-1.5 text-[11px] font-mono text-creator">
            <Wifi className="h-3.5 w-3.5" />
            <span>{presence.length} online now</span>
          </div>
        )}
      </header>

      {error && <ApiErrorBanner message={error} onRetry={loadData} />}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] items-start">
        {/* Members & Invitations */}
        <section className="space-y-5">
          <div className="rounded-[4px] border border-line bg-surface p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <UserPlus className="h-4 w-4 text-accent" />
              <h2 className="font-display text-lg font-semibold">Invite Collaborator</h2>
            </div>
            <form onSubmit={handleInvite} className="grid gap-3 sm:grid-cols-[1fr_140px_auto] items-end">
              <div className="space-y-1">
                <Label htmlFor="inv-email">Email</Label>
                <Input
                  id="inv-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="artist@studio.jp"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="inv-role">Role</Label>
                <select
                  id="inv-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as Exclude<RoleKey, "OWNER">)}
                  className="h-9 w-full rounded-[3px] border border-line-default bg-surface px-2.5 text-xs text-fg focus:outline-none focus:border-accent"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" size="sm" disabled={inviting}>
                {inviting ? "Sending…" : "Create Invite"}
              </Button>
            </form>

            {lastToken && (
              <div className="rounded-[3px] border border-accent/35 bg-accent-soft p-3 text-xs space-y-1.5">
                <p className="font-semibold text-fg">One-time invite token generated</p>
                <div className="flex items-center gap-2">
                  <code className="font-mono text-[11px] bg-surface border border-line px-2 py-1 rounded-[2px] truncate flex-1">
                    {lastToken}
                  </code>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      void navigator.clipboard?.writeText(lastToken);
                      toast.success("Copied invite token");
                    }}
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-line bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-accent" />
                <h2 className="font-display text-lg font-semibold">Project Members</h2>
              </div>
              <span className="font-mono text-[10px] text-fg-muted">{members.length} total</span>
            </div>

            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-[3px] bg-subtle" />
                ))}
              </div>
            ) : members.length === 0 ? (
              <p className="text-xs text-fg-muted italic py-4">No members returned.</p>
            ) : (
              <ul className="divide-y divide-line">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-white shrink-0"
                        style={{ backgroundColor: m.avatarColor || "#C63A2A" }}
                      >
                        {m.displayName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-fg truncate">{m.displayName}</p>
                        <p className="font-mono text-[10px] text-fg-muted truncate">{m.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {m.role === "OWNER" ? (
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-accent border border-accent/35 bg-accent-soft px-2 py-1 rounded-[2px]">
                          OWNER
                        </span>
                      ) : (
                        <>
                          <select
                            aria-label={`Role for ${m.displayName}`}
                            value={m.role}
                            onChange={(e) => handleRoleChange(m, e.target.value as RoleKey)}
                            className="h-7 rounded-[3px] border border-line-default bg-elevated px-2 font-mono text-[10px] text-fg focus:outline-none focus:border-accent"
                          >
                            {ASSIGNABLE_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            aria-label={`Remove ${m.displayName}`}
                            onClick={() => setRemoveTarget(m)}
                            className="p-1 text-fg-muted hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Right Column: Review Threads & Activity Log */}
        <section className="rounded-[4px] border border-line bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRightTab("threads")}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-semibold cursor-pointer pb-1 border-b-2",
                  rightTab === "threads"
                    ? "border-accent text-fg"
                    : "border-transparent text-fg-muted hover:text-fg"
                )}
              >
                <MessageSquare className="h-3.5 w-3.5 text-accent" />
                Threads ({threads.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab("activity")}
                className={cn(
                  "flex items-center gap-1.5 text-xs font-semibold cursor-pointer pb-1 border-b-2",
                  rightTab === "activity"
                    ? "border-accent text-fg"
                    : "border-transparent text-fg-muted hover:text-fg"
                )}
              >
                <Activity className="h-3.5 w-3.5 text-accent" />
                Activity ({activities.length})
              </button>
            </div>
            {rightTab === "threads" && (
              <div className="flex gap-1">
                {(["ALL", "OPEN", "RESOLVED"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setThreadFilter(status)}
                    className={cn(
                      "rounded-[2px] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] cursor-pointer",
                      threadFilter === status
                        ? "bg-accent text-[#FBF8F1]"
                        : "text-fg-secondary hover:bg-subtle"
                    )}
                  >
                    {status}
                  </button>
                ))}
              </div>
            )}
          </div>

          {rightTab === "activity" ? (
            activities.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No activity recorded yet"
                description="Studio mutations, policy changes, invites, and approved AI drafts appear here automatically."
              />
            ) : (
              <ul className="divide-y divide-line max-h-[520px] overflow-y-auto">
                {activities.map((act) => (
                  <li key={act.id} className="flex items-start gap-3 py-3">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-white shrink-0"
                      style={{ backgroundColor: act.actorColor || "#5A554E" }}
                    >
                      {act.actorInitials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-fg">
                        <strong>{act.actorName}</strong>{" "}
                        <span className="font-mono text-[11px] text-accent">{act.actionType}</span>{" "}
                        <span className="text-fg-secondary">{act.targetType}</span>
                      </p>
                      <p className="font-mono text-[10px] text-fg-muted mt-0.5">
                        {new Date(act.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : loading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-[3px] bg-subtle" />
              ))}
            </div>
          ) : visibleThreads.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No matching review threads"
              description="Post anchored feedback inside Story Studio scenes to track revisions here."
            />
          ) : (
            <ul className="space-y-3">
              {visibleThreads.map((t) => (
                <li
                  key={t.id}
                  className={cn(
                    "rounded-[3px] border p-3.5 space-y-2.5",
                    t.status === "RESOLVED"
                      ? "border-line bg-elevated/30 opacity-80"
                      : "border-line-default bg-elevated/50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
                      {t.targetType} · {t.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(t)}
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-accent hover:underline cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {t.status === "OPEN" ? "Resolve" : "Reopen"}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {t.comments.map((c) => (
                      <p key={c.id} className="text-xs leading-relaxed">
                        <strong className="text-fg">{c.authorName}: </strong>
                        <span className="text-fg-secondary">{c.body}</span>
                      </p>
                    ))}
                  </div>
                  <div className="flex gap-1.5 pt-1 border-t border-line/60">
                    <Input
                      value={replyDrafts[t.id] ?? ""}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Reply to thread…"
                      className="h-7 text-[11px] rounded-[3px]"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={() => handleReply(t.id)}
                    >
                      Reply
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
